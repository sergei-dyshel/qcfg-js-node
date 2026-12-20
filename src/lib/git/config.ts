/* eslint-disable @typescript-eslint/no-redundant-type-constituents */
/**
 * @file Everything related to git config.
 *
 *   See: https://git-scm.com/docs/git-config
 */
import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { extendsType } from "@sergei-dyshel/typescript/types";
import { Cmd } from "../cmdline-builder-ns";
import {
  Error as CommonError,
  logByDefault,
  noCheck,
  runCommand,
  withOutErr,
  type RunOptions,
} from "./common";

/** Errors related to git config invocations */
export class Error extends CommonError {
  protected static override namePrefix = "Git.Config.";
}

/**
 * `git config --get`
 *
 * Options:
 *
 * - `type`: If specified, enforces type of returned value. If not specified and key is known then
 *   type is inferred from key, otherwise type is `string`.
 * - `check`: If `true` throws an error if key is not found, otherwise returns `undefined`
 */
export async function get<K extends keyof KnownKeys>(
  key: K,
  options: Options & { type?: undefined; check: true } & RunOptions,
): Promise<ValueTypeToValue<KnownKeys[K]>>;
export async function get<K extends keyof KnownKeys>(
  key: K,
  options?: Options & { type?: undefined; check?: undefined | boolean } & RunOptions,
): Promise<ValueTypeToValue<KnownKeys[K]> | undefined>;

export async function get(
  key: string,
  options?: OptionsWithType & { check?: boolean } & RunOptions,
) {
  return getCustom(key, options);
}

export async function getCustom<T extends ValueType | undefined = undefined>(
  key: string,
  options: Options & { type?: T; check: true } & RunOptions,
): Promise<ValueTypeToValue<T>>;
export async function getCustom<T extends ValueType | undefined = undefined>(
  key: string,
  options?: Options & { type?: T; check?: undefined | boolean } & RunOptions,
): Promise<ValueTypeToValue<T> | undefined>;
export async function getCustom(
  key: string,
  options?: OptionsWithType & { check?: boolean } & RunOptions,
) {
  const type =
    options?.type ??
    (Object.hasOwn(knownKeys, key) ? knownKeys[key as keyof KnownKeys] : undefined);
  const result = await runCommand("config", ["--get", key], configSchema, {
    ...deepMerge(options, withOutErr, noCheck),
    type: type === "string" ? undefined : type,
  });
  if (result.exitCode == 1) {
    if (options?.check) throw new Error("Git config key not found: " + key);
    return undefined;
  }
  result.check();
  const value = result.stdout!.trimEnd();
  switch (type) {
    case "bool":
      // `--type bool` prints every boolean as "true" or "false"
      return value === "true";
    case "int":
      return Number(value);
    case "string":
    case undefined:
      return value;
  }
}

const globalGetCustom = getCustom;
const globalSetCustom = setCustom;

/**
 * Git config --set
 *
 * @param value If `key` is known then value type must match it. If undefined then {@link unset} is
 *   called to delete value.
 */

export async function set<K extends keyof KnownKeys>(
  key: K,
  value: ValueTypeToValue<KeyToValueType<K>>,
  options?: Options & RunOptions,
): Promise<void> {
  await setCustom(key, value, options);
}

export async function setCustom(
  key: string,
  value: Value,
  options?: Options & RunOptions,
): Promise<void> {
  await runCommand(["config"], [key, String(value)], configSchema, {
    ...deepMerge(logByDefault, withOutErr, options),
    type: valueType(value),
  });
}

export async function unset(key: keyof KnownKeys, options?: Omit<Options, "default"> & RunOptions) {
  return unsetCustom(key, options);
}

export async function unsetCustom(key: string, options?: Omit<Options, "default"> & RunOptions) {
  await runCommand(
    ["config"],
    ["--unset", key],
    configSchema,
    deepMerge(options, logByDefault, withOutErr),
  );
}

export async function setUser(
  name: string,
  email: string,
  options?: Omit<Options, "default"> & RunOptions,
) {
  await set("user.name", name, options);
  await set("user.email", email, options);
}

/** Getting/setting "remote.<name>.<key>" configs */
export namespace Remote {
  export async function get<K extends keyof KnownRemoteKeys>(
    remote: string,
    key: K,
    options?: Options & { type?: undefined; check: true } & RunOptions,
  ): Promise<ValueTypeToValue<KnownRemoteKeys[K]>>;
  export async function get<K extends keyof KnownRemoteKeys>(
    remote: string,
    key: K,
    options?: Options & { type?: undefined; check?: undefined | boolean } & RunOptions,
  ): Promise<ValueTypeToValue<KnownRemoteKeys[K]> | undefined>;

  export async function get(
    remote: string,
    key: string,
    options?: OptionsWithType & { check?: boolean } & RunOptions,
  ): Promise<Value | undefined> {
    return globalGetCustom(`remote.${remote}.${key}`, options);
  }

  export async function set<K extends keyof KnownRemoteKeys>(
    remote: string,
    key: K,
    value: ValueTypeToValue<RemoteKeyToValueType<K>>,
    options?: Options & RunOptions,
  ): Promise<void> {
    return globalSetCustom(`remote.${remote}.${key}`, value, options);
  }
}

const configSchema = Cmd.schema({
  global: Cmd.boolean(),
  local: Cmd.boolean(),
  type: Cmd.string(),
});

type Options = Omit<Cmd.Data<typeof configSchema>, "type">;

/** Possible value types for git config */
export type ValueType = "bool" | "int" | "string";
type OptionsWithType = Options & { type?: ValueType | undefined };

/** Supported config types */
type Value = string | number | boolean;

function valueType(value: Value) {
  return typeof value === "boolean" ? "bool" : typeof value === "number" ? "int" : undefined;
}

type KeyToValueTypeMap = Record<string, ValueType>;

const knownKeys = extendsType<KeyToValueTypeMap>()({
  "user.name": "string",
  "user.email": "string",

  /**
   * Set the length object names are abbreviated to.
   *
   * String values `auto` and `no` are not supported here.
   * https://git-scm.com/docs/git-config/#Documentation/git-config.txt-coreabbrev
   */
  "core.abbrev": "int",

  /**
   * If true this repository is assumed to be bare and has no working directory associated with it.
   * If this is the case a number of commands that require a working directory will be disabled,
   * such as git-add[1] or git-merge[1].
   *
   * This setting is automatically guessed by git-clone[1] or git-init[1] when the repository was
   * created. By default a repository that ends in "/.git" is assumed to be not bare (bare = false),
   * while all other repositories are assumed to be bare (bare = true).
   */
  "core.bare": "bool",

  /**
   * Path of the file with the ignore patterns of every repository of the user, on top of
   * `.gitignore` and `.git/info/exclude`. An empty value disables it.
   *
   * https://git-scm.com/docs/git-config#Documentation/git-config.txt-coreexcludesFile
   */
  "core.excludesFile": "string",

  /**
   * The path can be either absolute or relative. A relative path is taken as relative to the
   * directory where the hooks are run (see {@link https://git-scm.com/docs/githooks}).
   *
   * See {@link https://git-scm.com/docs/git-config#Documentation/git-config.txt-corehooksPath}.
   */
  "core.hooksPath": "string",

  /**
   * Controls which merge tool is used by git-mergetool[1].
   *
   * When not set, `git mergetool` picks the first tool it finds installed, which may be a GUI one.
   * Per-tool settings live under `mergetool.<tool>.*`.
   *
   * https://git-scm.com/docs/git-config#Documentation/git-config.txt-mergetool
   */
  "merge.tool": "string",

  /**
   * Whether to keep the original file with conflict markers, as `<file>.orig`, after `git
   * mergetool` resolves a conflict.
   *
   * https://git-scm.com/docs/git-config#Documentation/git-config.txt-mergetoolkeepBackup
   */
  "mergetool.keepBackup": "bool",

  /**
   * When set to true, automatically create a temporary stash entry before the operation begins, and
   * apply it after the operation ends.
   *
   * https://git-scm.com/docs/git-config/#Documentation/git-config.txt-rebaseautoStash
   */
  "rebase.autoStash": "bool",

  /**
   * If set to true or "refuse", git-receive-pack will deny a ref update to the currently checked
   * out branch of a non-bare repository. Another option is "updateInstead" which will update the
   * working tree if pushing into the current branch.
   *
   * https://git-scm.com/docs/git-config#Documentation/git-config.txt-receivedenyCurrentBranch
   */
  "receive.denyCurrentBranch": "string",

  /**
   * If set to true, .git/shallow can be updated when new refs require new shallow roots. Otherwise
   * those refs are rejected.
   */
  "receive.shallowUpdate": "bool",

  /**
   * If set to true, git-receive-pack will deny a ref update which is not a fast-forward. Use this
   * to prevent such an update via a push, even if that push is forced. This configuration variable
   * is set when initializing a shared repository.
   */
  "receive.denyNonFastForwards": "bool",
});

type KnownKeys = typeof knownKeys;

/** Values of known config keys, each typed after its key, for a single command. */
export type KnownValues = { [K in keyof KnownKeys]?: ValueTypeToValue<KnownKeys[K]> };

/**
 * Conversion from {@link ValueType} to typescript type.
 *
 * Useful for writing wrappers for config functions.
 */
export type ValueTypeToValue<T extends ValueType | undefined> = T extends "bool"
  ? boolean
  : T extends "int"
    ? number
    : string;

type KeyToValueType<K extends string | keyof KnownKeys> = K extends keyof KnownKeys
  ? KnownKeys[K]
  : ValueType;

type RemoteKeyToValueType<K extends string | keyof KnownRemoteKeys> =
  K extends keyof KnownRemoteKeys ? KnownRemoteKeys[K] : ValueType;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const knownRemoteKeys = {
  /**
   * The URL of a remote repository.
   *
   * https://git-scm.com/docs/git-config/#Documentation/git-config.txt-remoteltnamegturl
   */
  url: "string",

  /**
   * The default set of "refspec" for git-fetch.
   *
   * https://git-scm.com/docs/git-config/#Documentation/git-config.txt-remoteltnamegtfetch
   */
  fetch: "string",

  /**
   * The default program to execute on the remote side when pushing.
   *
   * https://git-scm.com/docs/git-config/#Documentation/git-config.txt-remoteltnamegtreceivepack
   */
  receivepack: "string",
} as const;

type KnownRemoteKeys = typeof knownRemoteKeys;
