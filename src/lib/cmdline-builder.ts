/**
 * @file
 *
 *   Build command line by providing object whose keys are translated to command line parameters and
 *   values are translated to parameter values. The translation goes according to the schema which
 *   is object with same keys and values being handler functions that descrbe how to translate
 *   particular argument.
 *
 *   Usage:
 *
 *   ```ts
 *   import * as Cmd from "@sergei-dyshel/cmdline-builder";
 *
 *   const schema = Cmd.schema({
 *     boolFlag: Cmd.boolean(),
 *   });
 *
 *   const extendSchema = Cmd.extend(
 *    schema,
 *    Cmd.schema({stringFlag: Cmd.string()}
 *   );
 *
 *   Cmd.build(extendSchema, { boolFlag: true, stringFlag: "value" });
 *   // => ["--bool-flag", "--string-flag", "value"]
 * ```
 */

import { camelCase, kebabCase } from "@sergei-dyshel/typescript/string";

/**
 * Specification of mapping from command line long option name to handler that describes how to
 * translate translate value to command line option value.
 */
export type Spec = Record<string, AnyHandler>;

/**
 * You are not supposed to use this type directly, use {@link schema} and {@link extend} function
 * instead.
 */
export type Schema = Spec;

export type Data<S extends Schema> = { [K in keyof S]+?: FromHandler<S[K]> };

/** Create schema out of spec. */
export function schema<S extends Spec>(spec: S): S {
  return spec;
}

export function extend<S1 extends Schema, S2 extends Schema>(s1?: S1, s2?: S2): S1 & S2 {
  return { ...s1, ...s2 } as S1 & S2;
}

export function boolean(options?: BooleanOptions): Handler<boolean> {
  return (name, value, defaultOptions) => emitBool(name, value, { ...options, ...defaultOptions });
}

export function string(options?: CommonArgOptions): Handler<string> {
  return (name, value, defaultOptions) =>
    value ? emitArg(name, value, { ...options, ...defaultOptions }) : [];
}

export function stringArray(options?: CommonArgOptions): Handler<string[]> {
  return (name, value, defaultOptions) =>
    value && value.length > 0
      ? value.flatMap((v) => emitArg(name, v, { ...options, ...defaultOptions }))
      : [];
}

export function booleanString(
  options?: CommonArgOptions & BooleanOptions,
): Handler<string | boolean> {
  return (name, value, defaultOptions) => {
    if (typeof value === "string") return emitArg(name, value, { ...options, ...defaultOptions });
    return emitBool(name, value, { ...options, ...defaultOptions });
  };
}

export function number(options?: CommonArgOptions): Handler<number> {
  return (name, value, defaultOptions) =>
    value === undefined ? [] : emitArg(name, String(value), { ...options, ...defaultOptions });
}

export function count(options?: CountOptions): Handler<number> {
  return (name, value, defaultOptions) =>
    value ? emitCount(name, value, { ...options, ...defaultOptions }) : [];
}

export function build<S extends Schema>(
  schema?: S,
  data?: Data<S>,
  defaultOptions?: CommonOptions,
): string[] {
  if (!data) return [];
  return Object.entries(schema ?? {}).flatMap(([name, handler]) =>
    (handler as Handler<any>)(name, data[name], defaultOptions),
  );
}

export interface BooleanOptions extends CommonOptions {
  /**
   * Default value of the flag is `true` and when `false` value is specified, add a negated
   * command-line parameter by adding `no` prefix (unsless custom parameter name is specified).
   *
   * Example:
   *
   * ```ts
   * const schema = Cmd.schema({
   *   boolFlag: Cmd.boolean({ invert: true }),
   * });
   *
   * Cmd.build(schema, true); // => []
   * Cmd.build(schema, false); // => ["--no-bool-flag"]
   * // false by default, unless { default: true} in options
   * Cmd.build(schema, {}); // => ["--no-bool-flag"]
   * ```
   */
  invert?: boolean;

  /** Default value if not specified */
  default?: boolean;

  /**
   * Emit `--name=true` or `--name=false` whenever a value is given (or defaulted), instead of a
   * bare `--name` for `true` only. Nothing is emitted without a value; {@link BooleanOptions.invert}
   * is ignored.
   */
  equals?: boolean;
}

type ArgType = string | number | boolean | string[] | number[];

type Handler<A extends ArgType> = (
  name: string,
  value: A | undefined,
  defaultOptions?: CommonOptions,
) => string[];

type ToHandler<T> = T extends ArgType ? Handler<T> : never;

type FromHandler<T> = T extends Handler<infer A> ? A : never;

type AnyHandler = ToHandler<ArgType>;

/** Common options for all flags */
export interface CommonOptions {
  /** Custom option name, must be already in kebab-case */
  custom?: string;

  /**
   * Use camelCase for argument names, instead of the default kebal-case.
   *
   * Names are derived from the schema key via `case-anything`, which treats a trailing lone capital
   * or a digit as its own word — `ignoreDnD` becomes `--ignore-dn-d`, not `--ignore-dnd`. Name keys
   * so the casing round-trips, or pin the flag with {@link CommonOptions.custom}.
   */
  camelCase?: boolean;
}

/** Common options for flags with arguments */
interface CommonArgOptions extends CommonOptions {
  /**
   * Emit argument as `--name=value` instead of `--name value`.
   *
   * Required for an option whose value is optional, such as git's `--untracked-files[=<mode>]`: the
   * command reads a separate argument as a positional one, e.g. a pathspec.
   */
  equals?: boolean;
}

function emitName(name: string, options?: CommonOptions, prefix = ""): string {
  return options?.custom ?? "--" + prefix + (options?.camelCase ? camelCase : kebabCase)(name);
}

function emitArg(name: string, value: string, options?: CommonArgOptions): string[] {
  const emittedName = emitName(name, options);
  return options?.equals ? [`${emittedName}=${value}`] : [emittedName, value];
}

function emitBool(name: string, value?: boolean, options?: BooleanOptions) {
  if (options?.equals) {
    const val = value ?? options.default;
    return val === undefined ? [] : [`${emitName(name, options)}=${val}`];
  }
  const prefix = options?.invert ? "no-" : "";
  const val = value ?? options?.default ?? false;
  const emitOnVal = options?.invert ?? false;
  return val == emitOnVal ? [] : [emitName(name, options, prefix)];
}

interface CountOptions {
  /** Single character that should be output as `-vvv` */
  char?: string;
}

function emitCount(name: string, count: number, options?: CountOptions) {
  return options?.char
    ? count > 0
      ? ["-" + options.char.repeat(count)]
      : []
    : Array.from({ length: count }, () => emitName(name));
}
