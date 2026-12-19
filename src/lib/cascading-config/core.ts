/**
 * @file Configuration resolved at runtime from rules and templates.
 *
 *   A rule holds a condition on the entity the configuration is for, such as the project a tool runs
 *   in, the names of the templates it applies and properties of its own. Every rule whose condition
 *   holds applies in order, its templates first and then its own properties, each merged deeply
 *   over the configuration so far, until a rule that stops the resolution. A template is a named
 *   block of configuration that rules apply and that other templates extend. The properties of a
 *   rule or a template sit beside the reserved ones rather than nested under a key of their own.
 */

import { normalizeArray } from "@sergei-dyshel/typescript/array";
import {
  deepMergeInto,
  deepMergeWith,
  type DeepMergeOptions,
} from "@sergei-dyshel/typescript/deep-merge";
import { LoggableError } from "@sergei-dyshel/typescript/error";
import { objectKeys, omit } from "@sergei-dyshel/typescript/object";

/** Properties that rules and templates reserve beside their configuration. */
export type ReservedKey = keyof RuleBase<unknown> | keyof TemplateBase;

/** Rule: a condition, the templates it applies and the configuration it sets on top. */
export type Rule<M, C> = RuleBase<M> & C;

/** Template: configuration that rules apply and other templates extend. */
export type Template<C> = TemplateBase & C;

/** Options of {@link resolveConfig}. */
export interface ResolveOptions<M, C> {
  /** Options of every deep merge of the resolution, e.g. to concatenate arrays. */
  mergeOptions?: DeepMergeOptions<C>;

  /** Called with each matching rule and its index, before the rule is applied. */
  onMatch?: (rule: Rule<M, C>, index: number) => void;
}

/**
 * Resolve the configuration that the matching rules and their templates build.
 *
 * NOTE: do not make the configuration type a union: the merge combines the properties of every
 * matching rule and template into one object, which need not match any single member.
 */
export function resolveConfig<M, C extends ConfigConstraint<C>>(
  rules: Rule<M, C>[],
  templates: Record<string, Template<C>>,
  matches: (condition: M) => boolean,
  options?: ResolveOptions<M, C>,
): C {
  const mergeOptions = options?.mergeOptions;
  /** Configuration of each template resolved so far, by template name. */
  const resolved = new Map<string, C>();
  /** Templates being resolved, each one inheriting from the next. */
  const inheritanceChain: string[] = [];

  const resolveTemplate = (name: string, referrer: string): C => {
    const cached = resolved.get(name);
    if (cached) return cached;
    if (inheritanceChain.includes(name))
      throw new TemplateInheritanceCycleError(
        "Template inheritance cycle: " +
          [...inheritanceChain.slice(inheritanceChain.indexOf(name)), name].join(" -> "),
      );
    if (!Object.hasOwn(templates, name))
      throw new InvalidTemplateNameError(`Template "${name}" of ${referrer} is not defined`);
    const template = templates[name];
    inheritanceChain.push(name);
    const inherited = normalizeArray(template.inherits).map((parent) =>
      resolveTemplate(parent, `template "${name}"`),
    );
    inheritanceChain.pop();
    const config = deepMergeWith(mergeOptions ?? {}, ...inherited, configOf(template) as C);
    resolved.set(name, config);
    return config;
  };

  const result = {} as C;
  for (const [index, rule] of rules.entries()) {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- match is a property, not a method
    if (!matches(rule.match)) continue;
    options?.onMatch?.(rule, index);
    const applied = normalizeArray(rule.templates).map((name) =>
      resolveTemplate(name, `rule at index ${index}`),
    );
    deepMergeInto(result, [...applied, configOf(rule) as C], mergeOptions);
    if (rule.stop) break;
  }
  return result;
}

/** Error in the rules or templates that stops the resolution. */
export class ResolveConfigError extends LoggableError {}

/** A rule or a template names a template that is not defined. */
export class InvalidTemplateNameError extends ResolveConfigError {}

/** A template inherits from itself, directly or through other templates. */
export class TemplateInheritanceCycleError extends ResolveConfigError {}

// PRIVATE

/**
 * Constraint on a configuration type: every property optional and none of them reserved.
 *
 * The reserved keys are checked in every member of a union, since `keyof` of a union holds only the
 * keys that all its members share.
 */
type ConfigConstraint<C> = (C extends unknown ? keyof C & ReservedKey : never) extends never
  ? Partial<C> extends C
    ? object
    : "every property of a configuration type is optional"
  : "a configuration type declares none of the reserved keys";

/** Properties of a rule other than its configuration. */
interface RuleBase<M> {
  /** Condition under which the rule applies. */
  match: M;

  /** Templates applied, in order, before the rule's own configuration. */
  templates?: string | string[];

  /** Whether resolution ends with this rule. */
  stop?: boolean;
}

/** Properties of a template other than its configuration. */
interface TemplateBase {
  /** Templates this one extends, applied in order before its own configuration. */
  inherits?: string | string[];
}

/** Reserved keys, as a record so that the compiler checks it holds every one of them. */
const RESERVED_KEYS: Record<ReservedKey, true> = {
  match: true,
  templates: true,
  stop: true,
  inherits: true,
};

/**
 * Configuration of a rule or a template: its properties without every reserved key.
 *
 * All four are stripped from both, since a rule typed structurally can still carry `inherits`.
 */
function configOf(source: object) {
  return omit(source as Record<string, unknown>, ...objectKeys(RESERVED_KEYS));
}
