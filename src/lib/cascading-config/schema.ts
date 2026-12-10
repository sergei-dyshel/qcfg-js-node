/**
 * @file Zod schemas of cascading configuration rules and templates, and of their conditions.
 */

import { assert } from "@sergei-dyshel/typescript/error";
import { zod } from "@sergei-dyshel/typescript/zod";
import type { ReservedKey, Rule, Template } from "./core";
import type { BoolMatch, NameMatch } from "./match";

/**
 * Schema of {@link NameMatch}.
 *
 * It does not compile a regular expression, so an invalid one fails only when a name is matched
 * against it, with the `SyntaxError` of the expression.
 */
export const nameMatchSchema: zod.ZodType<NameMatch> = zod.union([
  zod.string().describe("Exact name"),
  zod
    .object({ pattern: zod.string() })
    .strict()
    .describe("Glob pattern that the whole name matches, in which `*` does not match `/`"),
  zod
    .object({ regex: zod.string() })
    .strict()
    .describe("Regular expression that the whole name matches"),
]);

/**
 * Build a {@link BoolMatch} schema from the schema of the conditions it combines.
 */
export function boolMatchSchema<M extends zod.ZodTypeAny>(
  leaf: M,
): zod.ZodType<BoolMatch<zod.infer<M>>> {
  const schema: zod.ZodType<BoolMatch<zod.infer<M>>> = zod
    .lazy(() =>
      zod.union([
        zod
          .object({ and: zod.array(schema) })
          .strict()
          .describe("Holds when every condition holds"),
        zod
          .object({ or: zod.array(schema) })
          .strict()
          .describe("Holds when any condition holds"),
        zod.object({ not: schema }).strict().describe("Holds when the condition does not"),
        leaf,
      ]),
    )
    .describe("Condition, or conditions combined with `and`, `or` and `not`");
  return schema;
}

/**
 * Build a {@link Rule} schema from the schemas of its condition and of its configuration.
 *
 * NOTE: pass a condition schema that rejects `undefined`, i.e. not an optional one: every rule has
 * a `match`, and an optional schema would let a rule without one parse. The function asserts it.
 */
export function ruleSchema<M extends zod.ZodTypeAny, C extends zod.ZodRawShape & NoReservedKeys>(
  match: M,
  config: zod.ZodObject<C>,
): zod.ZodType<Rule<zod.infer<M>, zod.infer<zod.ZodObject<C>>>> {
  assert(!match.isOptional(), "Condition schema of a rule accepts undefined");
  /**
   * A new object rather than `config.extend()`, which keeps the catchall of `config`: zod checks
   * undeclared keys against a catchall even in strict mode, so a misspelled key would parse.
   */
  return zod
    .object({
      ...config.shape,
      match,
      templates: templateNamesSchema
        .optional()
        .describe("Templates the rule applies, in order, before its own properties"),
      stop: zod.boolean().optional().describe("Whether no later rule applies once this one does"),
    })
    .strict();
}

/**
 * Build a {@link Template} schema from the schema of its configuration.
 */
export function templateSchema<C extends zod.ZodRawShape & NoReservedKeys>(
  config: zod.ZodObject<C>,
): zod.ZodType<Template<zod.infer<zod.ZodObject<C>>>> {
  // a new object rather than `config.extend()`, for the catchall as in `ruleSchema`
  return zod
    .object({
      ...config.shape,
      inherits: templateNamesSchema
        .optional()
        .describe("Templates this one extends, applied in order before its own properties"),
    })
    .strict();
}

// PRIVATE

/** Constraint on a configuration shape: none of the reserved keys. */
type NoReservedKeys = Partial<Record<ReservedKey, never>>;

const templateNamesSchema = zod.union([zod.string(), zod.array(zod.string())]);
