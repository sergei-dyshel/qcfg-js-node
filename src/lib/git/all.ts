import { normalizeArray } from "@sergei-dyshel/typescript/array";
import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { assertInstanceOf } from "@sergei-dyshel/typescript/error";
import type { AnyFunction, Arrayable } from "@sergei-dyshel/typescript/types";
import { Cmd } from "../cmdline-builder-ns";
import { exists, isDirectory, isFile } from "../filesystem";
import { pathJoin, pathResolve } from "../path";
import { logRun } from "../runner";
import { Subprocess } from "../subprocess-ns";
import * as Branch from "./branch";
import {
  CHERRY_PICK_HEAD,
  Error,
  HEAD,
  internalRun,
  logByDefault,
  MERGE_HEAD,
  noCheck,
  preCmdArgs,
  runCommand,
  splitOutput,
  withOut,
  withOutErr,
  type RunOptions,
} from "./common";
import * as Config from "./config";
import * as Diff from "./diff";
import { Editor } from "./editor";
import * as Log from "./log";
import * as MergeBase from "./merge-base";
import * as Rebase from "./rebase";
import * as Remote from "./remote";
import * as RevParse from "./rev-parse";

export {
  Branch,
  Config,
  Diff,
  Editor,
  Error,
  HEAD,
  Log,
  MergeBase,
  Rebase,
  Remote,
  RevParse,
  type RunOptions,
};

export const DEFAULT_GIT_DIR = ".git";

/** Default remote name */
export const ORIGIN = "origin";

/** Default main branch name */
export const MASTER = "master";

export function origin(branch: string) {
  return `${ORIGIN}/${branch}`;
}

// TODO: implement parsing for git status
export type StatusEntry = string;

/**
 * Operation that can stop midway for the user to finish or abort it, such as a merge.
 *
 * NOTE: each value is the name of the git command of the operation, which {@link abortOperation}
 * runs with `--abort`.
 */
export enum InProgressOperation {
  REBASE = "rebase",
  MERGE = "merge",
  CHERRY_PICK = "cherry-pick",
}

/**
 * Object-oriented wrapper over the module's free functions.
 *
 * Deep-merges the options given to the constructor into every call, so common options (logging,
 * cwd, git binary, etc.) are configured once. Prefer this over the free `Git.*` functions in CLI
 * commands and tools — create a single instance per command and use its methods throughout.
 */
export class Instance {
  constructor(readonly options?: RunOptions) {}

  run = this.wrap(run);
  runTool = this.wrap(runTool);

  isRepoRoot = this.wrap(isRepoRoot);
  init = this.wrap(init);
  clone = this.wrap(clone);
  add = this.wrap(add);
  rm = this.wrap(rm);
  checkIgnore = this.wrap(checkIgnore);
  isIgnored = this.wrap(isIgnored);
  commit = this.wrap(commit);
  statusRaw = this.wrap(statusRaw);
  status = this.wrap(status);
  statusUpstream = this.wrap(statusUpstream);
  commitExists = this.wrap(commitExists);
  checkout = this.wrap(checkout);
  checkoutIndex = this.wrap(checkoutIndex);
  getBlob = this.wrap(getBlob);
  fetch = this.wrap(fetch);
  pull = this.wrap(pull);
  reset = this.wrap(reset);
  stash = this.wrap(stash);
  operationInProgress = this.wrap(operationInProgress);
  abortOperation = this.wrap(abortOperation);
  catFile = this.wrap(catFile);
  version = this.wrap(version);
  show = this.wrap(show);
  push = this.wrap(push);
  mergeBase = this.wrap(MergeBase.mergeBase);
  isAncestor = this.wrap(MergeBase.isAncestor);

  branch = this.wrap(Branch.branch);
  branchList = this.wrap(Branch.branchList);
  currentBranch = this.wrap(Branch.currentBranch);
  upstream = this.wrap(Branch.upstream);
  commitExistsOnRemote = this.wrap(Branch.commitExistsOnRemote);

  lsFilesRaw = this.wrap(lsFilesRaw);
  lsFiles = this.wrap(lsFiles);

  // REFACTOR: remove raw function
  revParseRaw = this.wrap(RevParse.raw);
  revParse = this.wrap(RevParse.hash);
  // REFACTOR: rename to just head
  revParseHead = this.wrap(RevParse.head);
  upstreamBranch = this.wrap(RevParse.upstreamBranch);
  showToplevel = this.wrap(RevParse.showToplevel);
  resolveGitDir = this.wrap(RevParse.resolveGitDir);
  gitDir = this.wrap(RevParse.gitDir);
  infoExcludePath = this.wrap(RevParse.infoExcludePath);

  getConfig = this.wrap(Config.get);
  getConfigCustom = this.wrap(Config.getCustom);
  setConfig = this.wrap(Config.set);
  setConfigCustom = this.wrap(Config.setCustom);
  unsetConfigCustom = this.wrap(Config.unsetCustom);
  unsetConfig = this.wrap(Config.unset);
  setUser = this.wrap(Config.setUser);
  setConfigRemote = this.wrap(Config.Remote.set);
  getConfigRemote = this.wrap(Config.Remote.get);

  remoteAdd = this.wrap(Remote.add);
  remoteRemove = this.wrap(Remote.remove);
  remoteList = this.wrap(Remote.list);
  remoteRename = this.wrap(Remote.rename);
  remoteSetUrl = this.wrap(Remote.setUrl);

  diffRaw = this.wrap(Diff.raw);
  diffParse = this.wrap(Diff.parse);
  diffNameOnly = this.wrap(Diff.nameOnly);

  logRaw = this.wrap(Log.raw);
  logParse = this.wrap(Log.parse);

  clean = this.wrap(clean);
  cleanDryRun = this.wrap(cleanDryRun);
  mergetool = this.wrap(mergetool);
  cherryPick = this.wrap(cherryPick);

  rebase = this.wrap(Rebase.rebase);
  rebaseInProgress = this.wrap(Rebase.inProgress);
  rebaseInteractive = this.wrap(Rebase.rebaseInteractive);
  rebaseDrop = this.wrap(Rebase.rebaseDrop);
  rebaseReword = this.wrap(Rebase.rebaseReword);
  rebaseRewordRange = this.wrap(Rebase.rebaseRewordRange);
  rebaseDo = this.wrap(Rebase.rebaseDo);

  // REFACTOR: add rest of git commands

  // TYPING: only accept functions with last parameter type extending RunOptions
  private wrap<F extends AnyFunction>(fn: F): F {
    return ((...args: Parameters<F>) => {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      args[fn.length - 1] = deepMerge(this.options, args[fn.length - 1]);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return fn(...args);
    }) as F;
  }
}

/**
 * Run arbitrary git command.
 *
 * Args should start with git command, e.g. `["commit", "-m", "message"]` Common args are
 * automatically prepended based on options.
 */
export async function run(args: string[], options?: RunOptions) {
  const fullCmd = [...preCmdArgs(options), ...args];
  logRun(["git", ...fullCmd], options?.log);
  return internalRun(fullCmd, options);
}

/**
 * Run arbitrary git tool.
 *
 * Properly sets environment variables GIT_DIR and GIT_WORK_TREE based on options.
 */
export async function runTool(args: string[], options?: RunOptions) {
  const env: NodeJS.ProcessEnv = {};

  // See https://git-scm.com/book/ms/v2/Git-Internals-Environment-Variables
  if (options?.workTree) env["GIT_WORK_TREE"] = options.workTree;
  if (options?.gitDir) env["GIT_DIR"] = options.gitDir;
  const runner = options?.runner ?? Subprocess.run;
  return runner(args, deepMerge(options?.run, { env }));
}

/**
 * Current directory is git repo root, i.e. contains .git file/directory
 *
 * NOTE: Doesn't check if it's VALID repo
 *
 * FIXME: Does not use runner, so only can be used for local paths
 */
export async function isRepoRoot(
  options?: RunOptions & {
    /** See {@link https://git-scm.com/docs/git-worktree#_description} for teminology. */
    allowMainWorktree?: boolean;
    allowLinkedWorktree?: boolean;
  },
) {
  const path = pathResolve(options?.cwd, options?.gitDir ?? DEFAULT_GIT_DIR);
  if (await exists(path)) {
    if ((options?.allowLinkedWorktree ?? true) && (await isFile(path))) return true;
    if ((options?.allowMainWorktree ?? true) && (await isDirectory(path))) return true;
  }
  return false;
}

/**
 * Create an empty Git repository or reinitialize an existing one
 *
 * https://git-scm.com/docs/git-init
 */
export async function init(
  options?: {
    /** Create directory if doesn't exist and run inside it */
    directory?: string;

    /**
     * Use <branch-name> for the initial branch in the newly created repository. If not specified,
     * fall back to the default name (currently `master`, but this is subject to change in the
     * future; the name can be customized via the `init.defaultBranch` configuration variable).
     *
     * {@link https://git-scm.com/docs/git-init#Documentation/git-init.txt-code--initial-branchltbranch-namegtcode}
     */
    initialBranch?: string;

    /**
     * Specify the directory from which templates will be used.
     *
     * {@link https://git-scm.com/docs/git-init#Documentation/git-init.txt-code--templatelttemplate-directorygtcode}
     *
     * {@link https://git-scm.com/docs/git-init#_template_directory}
     */
    template?: string;

    /**
     * Only print error and warning messages; all other output will be suppressed.
     */
    quiet?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "init",
    normalizeArray(options?.directory),
    Cmd.schema({ initialBranch: Cmd.string(), template: Cmd.string() }),
    deepMerge(logByDefault, options),
  );
}

/**
 * {@link https://git-scm.com/docs/git-clone}}
 */
export function clone(
  repository: string,
  options?: {
    /** Directory to clone to */
    directory?: string;
    /** Operate quietly. Progress is not reported to the standard error stream. */
    quiet?: boolean;
    /** Run verbosely. Does not affect the reporting of progress status to the standard error stream. */
    verbose?: boolean;
    /**
     * Progress status is reported on the standard error stream by default when it is attached to a
     * terminal, unless --quiet is specified. This flag forces progress status even if the standard
     * error stream is not directed to a terminal.
     */
    progress?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "clone",
    [repository, ...(options?.directory ? [options.directory] : [])],
    {},
    deepMerge(logByDefault, options),
  );
}

/**
 * `git add`
 *
 * https://www.git-scm.com/docs/git-add
 */
export async function add(
  pathspecs: string | string[] | undefined,
  options?: {
    /**
     * Update index with all modified files. If no pathspecs given, ALL files in working tree ad
     * updated
     */
    all?: boolean;
    /**
     * Update the index just where it already has an entry matching <pathspec>. If no <pathspec> is
     * given when -u option is used, ALL TRACKED files in the entire working tree are updated
     */
    update?: boolean;

    /** Allow adding otherwise ignored files. */
    force?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "add",
    typeof pathspecs === "string" ? [pathspecs] : pathspecs,
    { all: Cmd.boolean(), update: Cmd.boolean() },
    deepMerge(logByDefault, options),
  );
}

/**
 * `git rm`
 *
 * See {@link https://git-scm.com/docs/git-rm}.
 */
export async function rm(
  pathspecs: string | string[],
  options?: {
    /**
     * Use this option to unstage and remove paths only from the index. Working tree files, whether
     * modified or not, will be left alone.
     */
    cached?: boolean;
    /** Exit with a zero status even if no files matched. */
    ignoreUnmatch?: boolean;
    /**
     * Git rm normally outputs one line (in the form of an rm command) for each file removed. This
     * option suppresses that output.
     */
    quiet?: boolean;
    /** Allow recursive removal when a leading directory name is given. */
    recursive?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "rm",
    normalizeArray(pathspecs),
    {
      cached: Cmd.boolean(),
      ignoreUnmatch: Cmd.boolean(),
      recursive: Cmd.boolean({ custom: "-r" }),
    },
    deepMerge(logByDefault, options),
  );
}

/**
 * `git check-ignore`
 *
 * Exit status:
 *
 * - 0 - One or more of the provided paths is ignored.
 * - 1 - None of the provided paths are ignored.
 * - 128 - A fatal error was encountered.
 *
 * See {@link https://git-scm.com/docs/git-check-ignore}.
 */
export async function checkIgnore(
  paths: string | string[],
  options?: {
    /** Don’t output anything, just set exit status. This is only valid with a single pathname. */
    quiet?: boolean;
    /**
     * Instead of printing the paths that are excluded, for each path that matches an exclude
     * pattern, print the exclude pattern together with the path.
     */
    verbose?: boolean;
  } & RunOptions,
) {
  return runCommand("check-ignore", normalizeArray(paths), {}, deepMerge(options, withOut));
}

/**
 * Check if path is ignored.
 *
 * Uses {@link checkIgnore}.
 */
export async function isIgnored(path: string, options?: RunOptions) {
  const result = await checkIgnore(path, deepMerge(options, { run: { allowedExitCodes: [0, 1] } }));
  return result.exitCode === 0;
}

/**
 * `git commit`
 *
 * https://git-scm.com/docs/git-commit
 */
export async function commit(
  options?: {
    /**
     * Automatically stage files that have been modified and deleted, but new files you have not
     * told Git about are not affected
     */
    all?: boolean;
    message?: string;
    allowEmpty?: boolean;
    /** Replace the tip of the current branch by creating a new commit */
    amend?: boolean;
    verbose?: boolean;
    quiet?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "commit",
    [],
    Cmd.schema({
      message: Cmd.string(),
      allowEmpty: Cmd.boolean(),
      all: Cmd.boolean(),
      amend: Cmd.boolean(),
    }),
    deepMerge(logByDefault, options),
  );
}

/**
 * `git status`
 *
 * See: https://git-scm.com/docs/git-status.
 */
export async function statusRaw(
  args: Arrayable<string>,
  options?: StatusOptions & {
    porcelain?: boolean;
    nullTerminated?: boolean;
  } & RunOptions,
) {
  return runCommand("status", args, statusSchema, options);
}

export enum StatusUpstream {
  AHEAD,
  BEHIND,
  DIVERGED,
  UP_TO_DATE,
}

export async function statusUpstream(
  options?: RunOptions & {
    /** When false, raise error if can not determine status */
    allowUnknown?: boolean;
  },
): Promise<StatusUpstream | undefined> {
  const result = await statusRaw(undefined, deepMerge(deepMerge(options, withOutErr)));
  if (result.stdout!.includes("Your branch is ahead")) return StatusUpstream.AHEAD;
  if (result.stdout!.includes("Your branch is behind")) return StatusUpstream.BEHIND;
  if (result.stdout!.includes("have diverged")) return StatusUpstream.DIVERGED;
  if (result.stdout!.includes("Your branch is up to date")) return StatusUpstream.UP_TO_DATE;

  // can happen if there is no upstream branch
  if (options?.allowUnknown) return undefined;
  throw new Error.Other("Can not determite status against upstream", { data: [result.stdout!] });
}

export interface StatusOptions {
  /**
   * Specify the handling of untracked files (default - "all");
   *
   * - "no" - Show no untracked files.
   * - "normal" - Show untracked files and directories.
   * - "all" - Also show individual files in untracked directories.
   *   https://git-scm.com/docs/git-status#Documentation/git-status.txt---untracked-filesmode
   */
  untrackedFiles?: "no" | "normal" | "all";
}

/**
 * `git status --porcelain -z`
 *
 * Parse printed list of entries.
 *
 * See {@link statusRaw}
 */
export async function status(options?: StatusOptions & RunOptions): Promise<StatusEntry[]> {
  const result = await statusRaw(undefined, {
    ...deepMerge(options, withOutErr),
    porcelain: true,
    nullTerminated: true,
  });
  const lines = splitOutput(result.stdout!, true /* nullTerminated */);
  return lines.map((line) => line);
}

const statusSchema = Cmd.schema({
  // the value goes in the same argument, since git reads a separate one as a pathspec
  untrackedFiles: Cmd.string({ equals: true }),
});

export async function commitExists(hash: string, options?: RunOptions) {
  // eslint-disable-next-line unicorn/no-incorrect-template-string-interpolation -- `^{commit}` is git revision syntax
  const result = await catFile(`${hash}^{commit}`, {
    ...deepMerge(options, withOutErr, noCheck),
    exists: true,
  });
  if (result.exitCode === 128) return false;
  result.check();
  return true;
}

/**
 * `git checkout`
 *
 * See: https://www.git-scm.com/docs/git-checkout
 */
export async function checkout(
  args: string | string[],
  options?: {
    /** Throw away local changes */
    force?: boolean;

    quiet?: boolean;
  } & Cmd.Data<typeof checkoutSchema> &
    RunOptions,
) {
  return runCommand(
    "checkout",
    typeof args === "string" ? [args] : args,
    checkoutSchema,
    deepMerge(logByDefault, options),
  );
}

/**
 * `git checkout-index`
 *
 * Copies files from the index to the working tree. Unless `force` is given, files already existing
 * in the working tree are left untouched and reported with exit code 1, same as files that could
 * not be written (the latter also print on stderr, which `quiet` does not suppress).
 *
 * See: https://www.git-scm.com/docs/git-checkout-index
 */
export async function checkoutIndex(
  options?: {
    /** Throw away local changes */
    force?: boolean;

    quiet?: boolean;
  } & Cmd.Data<typeof checkoutIndexSchema> &
    RunOptions,
) {
  return runCommand("checkout-index", [], checkoutIndexSchema, deepMerge(logByDefault, options));
}

/**
 * `git show`
 *
 * See: https://www.git-scm.com/docs/git-checkout
 */
export async function show(obj: string, options?: RunOptions) {
  return runCommand("show", [obj], {}, options);
}

export async function getBlob(hash: string, options?: RunOptions) {
  const result = await show(hash, deepMerge(options, withOutErr));
  assertInstanceOf(
    result,
    Subprocess.RunResult,
    "getBlob requires a Runner that captures stdout as a Buffer",
  );
  return result.stdoutBuffer!;
}

/**
 * `git fetch`
 *
 * See: https://www.git-scm.com/docs/git-fetch
 */
export async function fetch(
  args?: Arrayable<string>,
  options?: {
    quiet?: boolean;
    verbose?: boolean;
  } & RunOptions,
) {
  return runCommand("fetch", args, {}, deepMerge(logByDefault, options));
}

/**
 * `git pull`
 *
 * See: https://www.git-scm.com/docs/git-pull
 */
export async function pull(
  args?: Arrayable<string>,
  options?: {
    /**
     * Instead of merging fetched changes, rebase the current branch on top of the upstream branch.
     *
     * See
     * {@link https://git-scm.com/docs/git-pull#Documentation/git-pull.txt---rebasefalsetruemergesinteractive}.
     */
    rebase?: boolean;

    /**
     * Automatically stash local changes before the operation and apply them back afterwards.
     *
     * See {@link https://git-scm.com/docs/git-pull#Documentation/git-pull.txt---autostash}.
     */
    autostash?: boolean;

    quiet?: boolean;
    verbose?: boolean;
  } & RunOptions,
) {
  return runCommand("pull", args, pullSchema, deepMerge(logByDefault, options));
}

/**
 * `git reset`
 *
 * {@link https://git-scm.com/docs/git-reset}
 */
export async function reset(
  args: string | string[],
  options?: {
    quiet?: boolean;
    soft?: boolean;
    mixed?: boolean;
    hard?: boolean;
    merge?: boolean;
    keep?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "reset",
    typeof args === "string" ? [args] : args,
    {
      soft: Cmd.boolean(),
      mixed: Cmd.boolean(),
      hard: Cmd.boolean(),
      merge: Cmd.boolean(),
      keep: Cmd.boolean(),
    },
    deepMerge(logByDefault, options),
  );
}

/**
 * `git cat-file`
 *
 * See: https://www.git-scm.com/docs/git-cat-file
 */
export async function catFile(obj: string, options?: Cmd.Data<typeof catFileSchema> & RunOptions) {
  return runCommand("cat-file", [obj], catFileSchema, options);
}

/**
 * `git --version`
 *
 * Returns git version in semver format
 */
export async function version(options?: RunOptions) {
  const result = await runCommand(
    "version",
    [],
    {},
    deepMerge(options, { run: { stdout: "pipe" } }),
  );
  const verStr = result.stdout!.trimEnd();
  const match = /^git version ((\d+)\.(\d+)\.(\d+))/.exec(verStr);
  if (!match) throw new Error.Parse("Failed to parse git version output: " + verStr);
  return match[1];
}

/**
 * `git push`
 *
 * See {@link https://git-scm.com/docs/git-push}.
 */
export async function push(
  args?: string | string[],
  options?: {
    /**
     * Suppress all output, including the listing of updated refs, unless an error occurs. Progress
     * is not reported to the standard error stream.
     */
    quiet?: boolean;

    verbose?: boolean;
    /**
     * Usually, the command refuses to update a remote ref that is not an ancestor of the local ref
     * used to overwrite it. Also, when --force-with-lease option is used, the command refuses to
     * update a remote ref whose current value does not match what is expected.
     *
     * This flag disables these checks, and can cause the remote repository to lose commits; use it
     * with care.
     *
     * See {@link https://git-scm.com/docs/git-push#Documentation/git-push.txt---force}.
     */
    force?: boolean;
    /**
     * Toggle the pre-push hook (see githooks[5]). The default is --verify, giving the hook a chance
     * to prevent the push. With --no-verify, the hook is bypassed completely.
     */
    verify?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "push",
    args,
    {
      verify: Cmd.boolean({ invert: true, default: true }),
    },
    deepMerge(logByDefault, options),
  );
}

export interface LsFilesOptions {
  /**
   * Show all files cached in Git's index, i.e. all tracked files.
   *
   * (This is the default if no -c/-s/-d/-o/-u/-k/-m/--resolve-undo options are specified.)
   */
  cached?: boolean;

  /** Show other (i.e. untracked) files in the output */
  others?: boolean;

  /** Show staged contents' mode bits, object name and stage number in the output. */
  stage?: boolean;

  /**
   * Show only ignored files in the output.
   *
   * Must be used with either an explicit `cached` or `others`. When showing files in the index
   * (i.e. when used with `cached`), print only those files matching an exclude pattern. When
   * showing "other" files (i.e. when used with `others`), show only those matched by an exclude
   * pattern. Standard ignore rules are not automatically activated; therefore, at least one of the
   * --exclude* options is required.
   */
  ignored?: boolean;

  /**
   * Show information about unmerged files in the output, but do not show any other tracked files
   * (forces `stage`, overrides `cached`).
   */
  unmerged?: boolean;

  /**
   * Use NUL line terminator instead of newline.
   *
   * See {@link lsFiles}
   */
  nullTerminated?: boolean;
}

/**
 * `git ls-files`
 *
 * Raw variant that returns the subprocess result. For parsed output, use {@link lsFiles}.
 *
 * @param files Files to show. If no files are given all files which match the other specified
 *   criteria are shown.
 *
 *   See {@link https://git-scm.com/docs/git-ls-files}
 */
export async function lsFilesRaw(files: Arrayable<string>, options?: LsFilesOptions & RunOptions) {
  return runCommand("ls-files", normalizeArray(files), lsFilesSchema, options);
}

/**
 * `git ls-files`
 *
 * Returns parsed list of file paths.
 *
 * See {@link lsFilesRaw}
 */
export async function lsFiles(
  files: Arrayable<string>,
  options?: Omit<LsFilesOptions, "nullTerminated"> & RunOptions,
): Promise<string[]> {
  const result = await lsFilesRaw(files, {
    ...deepMerge(options, withOutErr),
    nullTerminated: true,
  });
  return splitOutput(result.stdout!, true /* nullTerminated */);
}

/**
 * `git stash <subcommand>`
 *
 * The options follow the subcommand, since `git stash` reads options before it as those of `push`.
 *
 * https://git-scm.com/docs/git-stash
 */
export async function stash(
  subcommand: string,
  args?: Arrayable<string>,
  options?: Cmd.Data<typeof stashSchema> & RunOptions,
) {
  return runCommand(["stash", subcommand], args, stashSchema, deepMerge(logByDefault, options));
}

/** Options of {@link stash}, each taken only by some of its subcommands. */
const stashSchema = Cmd.schema({
  /** Description of the stash entry, for `push` and `store`. */
  message: Cmd.string(),

  /** Suppress feedback messages, for `push`, `apply`, `pop`, `drop` and `store`. */
  quiet: Cmd.boolean(),
});

/**
 * Operation that stopped for the user to finish or abort it, `undefined` when there is none.
 *
 * A rebase is told by its state directory, a merge and a cherry-pick by the `MERGE_HEAD` and
 * `CHERRY_PICK_HEAD` refs of the working tree, which git deletes when the operation ends.
 */
export async function operationInProgress(
  options?: RunOptions,
): Promise<InProgressOperation | undefined> {
  /**
   * IMPROVE: detect a cherry-pick of several commits resumed after a conflict was resolved, which
   * only `sequencer/todo` records once `CHERRY_PICK_HEAD` is gone, and tell `git am` from a rebase:
   * both leave a `rebase-apply` directory, which {@link Rebase.inProgress} takes for a rebase.
   *
   * BUG: with a {@link RunOptions.runner} that runs git on another host, the checks of the git
   * directory look at the local filesystem, so they miss an operation in progress there. Fix by
   * asking git through the runner, e.g. `git rev-parse --quiet --verify MERGE_HEAD`.
   */
  if (await Rebase.inProgress(options)) return InProgressOperation.REBASE;
  const gitDir = await RevParse.gitDir({ ...options, pathFormat: "absolute" });
  if (await exists(pathJoin(gitDir, MERGE_HEAD))) return InProgressOperation.MERGE;
  if (await exists(pathJoin(gitDir, CHERRY_PICK_HEAD))) return InProgressOperation.CHERRY_PICK;
  return undefined;
}

/**
 * `git <operation> --abort`
 *
 * Abort the operation in progress, restoring the state from before it began.
 */
export async function abortOperation(operation: InProgressOperation, options?: RunOptions) {
  return runCommand(operation, ["--abort"], {}, deepMerge(logByDefault, options));
}

/**
 * `git mergetool`
 *
 * Run merge conflict resolution tools to resolve merge conflicts.
 *
 * See {@link https://git-scm.com/docs/git-mergetool}.
 */
export async function mergetool(
  files?: Arrayable<string>,
  options?: {
    /**
     * Use the merge resolution program specified by <tool>.
     *
     * See
     * {@link https://git-scm.com/docs/git-mergetool#Documentation/git-mergetool.txt---toollttoolgt}.
     */
    tool?: string;

    /**
     * When set, the default merge tool will be read from the configured `merge.guitool` variable
     * instead of `merge.tool`.
     *
     * See {@link https://git-scm.com/docs/git-mergetool#Documentation/git-mergetool.txt---gui}.
     */
    gui?: boolean;

    /**
     * Prompt before each invocation of the merge resolution program to give the user a chance to
     * skip the path. Enabled by default.
     *
     * See {@link https://git-scm.com/docs/git-mergetool#Documentation/git-mergetool.txt---prompt}.
     */
    prompt?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "mergetool",
    normalizeArray(files),
    mergetoolSchema,
    deepMerge(logByDefault, options),
  );
}

export interface CleanOptions {
  /** Be quiet, only report errors, but not the files that are successfully removed. */
  quiet?: boolean;

  /** Don’t actually remove anything, just show what would be done */
  dryRun?: boolean;

  /**
   * Normally, when no <pathspec> is specified, git clean will not recurse into untracked
   * directories to avoid removing too much. Specify -d to have it recurse into such directories as
   * well. If a <pathspec> is specified, -d is irrelevant; all untracked files matching the
   * specified paths (with exceptions for nested git directories mentioned under --force) will be
   * removed.
   */
  removeDirectories?: boolean;

  /**
   * If the Git configuration variable clean.requireForce is not set to false, git clean will refuse
   * to delete files or directories unless given -f. Git will refuse to modify untracked nested git
   * repositories (directories with a .git subdirectory) unless a second -f is given.
   */
  force?: boolean;

  /**
   * Don’t use the standard ignore rules (see gitignore[5]), but still use the ignore rules given
   * with -e options from the command line. This allows removing all untracked files, including
   * build products. This can be used (possibly in conjunction with git restore or git reset) to
   * create a pristine working directory to test a clean build.
   *
   * https://git-scm.com/docs/git-clean#Documentation/git-clean.txt--x
   */
  ignored?: boolean;

  /**
   * Remove only files ignored by Git. This may be useful to rebuild everything from scratch, but
   * keep manually created files.
   */
  ignoredOnly?: boolean;

  /**
   * Patterns added to the ignore rules, in the gitignore syntax, so that `!pattern` cancels an
   * earlier pattern or an ignore rule. Under {@link CleanOptions.ignoredOnly} the files they match
   * are removed, since that mode removes the ignored files.
   */
  exclude?: string[];
}

/**
 * `git clean`
 *
 * https://git-scm.com/docs/git-clean
 */
export async function clean(pathspecs: string[], options?: CleanOptions & RunOptions) {
  return runCommand("clean", pathspecs, cleanSchema, deepMerge(logByDefault, options));
}

/**
 * List the paths that `git clean` with the options would remove, without removing them.
 */
export async function cleanDryRun(
  pathspecs: string[],
  options?: Omit<CleanOptions, "dryRun" | "quiet"> & RunOptions,
): Promise<string[]> {
  const result = await runCommand("clean", pathspecs, cleanSchema, {
    // git translates its messages, so the prefix below is matched in the C locale
    ...deepMerge(options, withOutErr, { run: { env: { LC_ALL: "C" } } }),
    dryRun: true,
  });
  // a line of another kind, such as that of a nested repository it skips, is kept as it is
  return splitOutput(result.stdout!).map((line) => line.replace(/^Would remove /, ""));
}

/**
 * `git cherry-pick`
 *
 * See {@link https://git-scm.com/docs/git-cherry-pick}.
 */
export async function cherryPick(
  commits: Arrayable<string>,
  options?: {
    /**
     * If the current HEAD is the same as the parent of the cherry-picked commit, then a
     * fast-forward to this commit will be performed.
     *
     * See {@link https://git-scm.com/docs/git-cherry-pick#Documentation/git-cherry-pick.txt---ff}.
     */
    ff?: boolean;

    /**
     * By default, cherry-picking an empty commit will fail, indicating that an explicit invocation
     * is needed. This option overrides that behavior, allowing empty commits to be preserved
     * automatically in a cherry-pick.
     *
     * See
     * {@link https://git-scm.com/docs/git-cherry-pick#Documentation/git-cherry-pick.txt---allow-empty}.
     */
    allowEmpty?: boolean;

    /**
     * Apply the changes but do not create a commit. The staged and working tree will be updated
     * with the changes.
     *
     * See {@link https://git-scm.com/docs/git-cherry-pick#Documentation/git-cherry-pick.txt--n}.
     */
    noCommit?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "cherry-pick",
    normalizeArray(commits),
    cherryPickSchema,
    deepMerge(logByDefault, options),
  );
}

const checkoutSchema = Cmd.schema({
  branch: Cmd.string({ custom: "-b" }),
  branchForce: Cmd.string({ custom: "-B" }),
  force: Cmd.boolean(),
  detach: Cmd.boolean(),
});

const checkoutIndexSchema = Cmd.schema({
  /** Check out all files in the index */
  all: Cmd.boolean(),
  /** Update stat information in the index for the files checked out */
  index: Cmd.boolean(),
});

const catFileSchema = Cmd.schema({
  /** Just check if object exists */
  exists: Cmd.boolean({ custom: "-e" }),
});

const lsFilesSchema = Cmd.schema({
  ignored: Cmd.boolean(),
  unmerged: Cmd.boolean(),
  cached: Cmd.boolean(),
  stage: Cmd.boolean(),
  others: Cmd.boolean(),
});

const cleanSchema = Cmd.schema({
  dryRun: Cmd.boolean(),
  removeDirectories: Cmd.boolean({ custom: "-d" }),
  force: Cmd.boolean(),
  ignored: Cmd.boolean({ custom: "-x" }),
  ignoredOnly: Cmd.boolean({ custom: "-X" }),
  exclude: Cmd.stringArray({ custom: "-e" }),
});

const pullSchema = Cmd.schema({
  rebase: Cmd.boolean(),
  autostash: Cmd.boolean(),
});

const mergetoolSchema = Cmd.schema({
  tool: Cmd.string(),
  gui: Cmd.boolean(),
  prompt: Cmd.boolean({ invert: true, default: true }),
});

const cherryPickSchema = Cmd.schema({
  ff: Cmd.boolean(),
  allowEmpty: Cmd.boolean(),
  noCommit: Cmd.boolean(),
});
