import { normalizeArray } from "@sergei-dyshel/typescript/array";
import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { LoggableError, assert } from "@sergei-dyshel/typescript/error";
import { pick } from "@sergei-dyshel/typescript/object";
import type { Arrayable } from "@sergei-dyshel/typescript/types";
import { Cmd } from "../cmdline-builder-ns";
import {
  logRun,
  type Command,
  type RunLogOptions,
  type Runner,
  type RunOptions as RunnerRunOptions,
} from "../runner";
import { Subprocess } from "../subprocess-ns";
import type { KnownValues } from "./config";

export type { RunnerRunOptions };

/** Base class for all errors */
export class Error extends LoggableError {
  protected static override namePrefix = "Git.";
}

export namespace Error {
  /** Error originated from failure of git command but not recognized specifically */
  export class Other extends Error {
    protected static override namePrefix = "Git.Error.";
  }

  /** Errors when parsing git command output by functions in this module */
  export class Parse extends Error {
    protected static override namePrefix = "Git.Error.";
  }

  export class NotAGitRepo extends Error {
    protected static override namePrefix = "Git.Error.";
  }

  export class NotAGitDir extends Error {
    protected static override namePrefix = "Git.Error.";
  }
}

/**
 * Git options common for all commands
 *
 * See {@link https://git-scm.com/docs/git}.
 */
/**
 * Options common to all git commands.
 *
 * Passed to `git` comman line as argument preceeing subcommand, e.g.
 *
 *     git -C <cwd> <subcommand> <args>
 */
export interface CommonOptions {
  /**
   * Directory in which to run git command, passed to git as `git -C`
   *
   * All paths and pathspecs passed to git are relative to this directory.
   */
  cwd?: string;
  /**
   * Do not pipe Git output into a pager.
   */
  noPager?: boolean;
  /**
   * Set the path to the repository (".git" directory)
   *
   * Interpreted relative to {@link RunOptions.cwd}.
   * {@link https://git-scm.com/docs/git#Documentation/git.txt---git-dirltpathgt}
   */
  gitDir?: string;

  /**
   * Set the path to the working tree.
   *
   * Interpreted relative to {@link RunOptions.cwd}.
   */
  workTree?: string;

  /**
   * Configuration values for this command only, passed to git as `-c <name>=<value>`.
   *
   * {@link https://git-scm.com/docs/git#Documentation/git.txt--cltnamegtltvaluegt}
   */
  config?: KnownValues;
}

/**
 * Options for running git command.
 *
 * Beside common flags for git command {@link CommonOptions} has options determining how to run git
 * dubprocess.
 */
export type RunOptions = CommonOptions & {
  /** Path to git executable. By default use `git`. */
  gitBin?: string;

  /** Runner used to execute the git subprocess. Defaults to {@link Subprocess.run}. */
  runner?: Runner;

  /** Options forwarded to the underlying subprocess runner (cwd, env, stdio, etc.). */
  run?: Subprocess.RunOptions;

  /**
   * Options for logging git command
   *
   * NOTE: these are unrelated to log options of underlying runner. The logged command line is the
   * one git runs, without the path to the git executable.
   */
  log?: RunLogOptions;
};

/**
 * Extracts only {@link RunOptions} properties from an extended options object.
 *
 * Useful when a helper receives command-specific options but must forward only the run-level part
 * to other git commands it runs internally.
 */
export function pickRunOptions(options: RunOptions | undefined): RunOptions | undefined {
  return options
    ? pick(
        options,
        "cwd",
        "noPager",
        "gitDir",
        "workTree",
        "config",
        "gitBin",
        "runner",
        "run",
        "log",
      )
    : undefined;
}

export async function internalRun(args: string[], options?: RunOptions) {
  try {
    const runner = options?.runner ?? Subprocess.run;
    return await runner([options?.gitBin ?? "git", ...args], options?.run);
  } catch (err) {
    // wrap all errors other than throwed by this module
    if (err instanceof Error) throw err;
    throw Error.Other.wrap(err, "Git command failed");
  }
}

/** Command schema with git options common for multiple commands. */
const commonSchema = Cmd.schema({
  quiet: Cmd.boolean(),
  verbose: Cmd.boolean(),
  progress: Cmd.boolean(),

  /** Give the output in an easy-to-parse format for scripts */
  porcelain: Cmd.boolean(),
  /** Terminate entries with NUL, instead of LF */
  nullTerminated: Cmd.boolean({ custom: "-z" }),

  force: Cmd.boolean(),
});

/** Options that come before command in git command line, apart from {@link CommonOptions.config} */
const preCmdSchema = Cmd.schema({
  noPager: Cmd.boolean(),
  gitDir: Cmd.string(),
  workTree: Cmd.string(),
  cwd: Cmd.string({ custom: "-C" }),
});

/**
 * Build the arguments that come before the command in git command line.
 */
export function preCmdArgs(options: RunOptions | undefined) {
  const config = Object.entries(options?.config ?? {}).flatMap(([key, value]) => [
    "-c",
    `${key}=${String(value)}`,
  ]);
  return [...Cmd.build(preCmdSchema, options), ...config];
}

type GitCommandOptions = Cmd.Data<typeof commonSchema>;

export async function runCommand<S extends Cmd.Schema>(
  command: Command,
  args: Arrayable<string>,
  commandSchema: S,
  options?: Cmd.Data<S> & GitCommandOptions & RunOptions,
) {
  const fixedArgs = normalizeArray(args);
  const fullCmd = [
    ...preCmdArgs(options),
    ...(typeof command === "string" ? [command] : command),
    ...Cmd.build(Cmd.extend(commonSchema, commandSchema), options),
    ...fixedArgs,
  ];
  logRun(["git", ...fullCmd], options?.log);
  return internalRun(fullCmd, deepMerge<RunOptions>({ run: { check: true } }, options));
}

export function splitOutput(output: string, nullTerminated = false): string[] {
  const lines = output.split(nullTerminated ? "\0" : "\n");
  assert(
    lines[lines.length - 1] === "",
    "Git output is supposed to end with delimiter character",
    output,
  );
  lines.pop();
  return lines;
}

/** Enable logging by default in modifying commands */
export const logByDefault = { log: { shouldLog: true } } as RunOptions;

export const withOut = {
  run: {
    stdout: "pipe",
  },
} as const;

export const withOutErr = {
  run: {
    stdout: "pipe",
    stderr: "pipe",
  },
} as const;

export const noCheck = {
  run: {
    check: false,
  },
} as const;

/**
 * Names the commit on which you based the changes in the working tree.
 *
 * https://git-scm.com/docs/git-rev-parse#Documentation/git-rev-parse.txt-HEAD
 */
export const HEAD = "HEAD";

/**
 * Records the branch which you fetched from a remote repository with your last git fetch
 * invocation.
 *
 * https://git-scm.com/docs/git-rev-parse#Documentation/git-rev-parse.txt-FETCHHEAD
 */
export const FETCH_HEAD = "FETCH_HEAD";

/**
 * Records the commits which you are merging into your branch while a merge is in progress.
 *
 * https://git-scm.com/docs/git-rev-parse#Documentation/git-rev-parse.txt-MERGEHEAD
 */
export const MERGE_HEAD = "MERGE_HEAD";

/**
 * Records the commit which you are cherry-picking while a cherry-pick is in progress.
 *
 * https://git-scm.com/docs/git-rev-parse#Documentation/git-rev-parse.txt-CHERRYPICKHEAD
 */
export const CHERRY_PICK_HEAD = "CHERRY_PICK_HEAD";
