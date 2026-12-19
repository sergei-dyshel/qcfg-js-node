/**
 * @file Maintains synchronized copies of project-local dotfiles and config files.
 *
 *   Files that must live inside a project directory but should not be committed to the project's own
 *   repository (e.g. editor settings) are tracked in a separate git repository sharing the
 *   project's working tree. That repository is a clone of a central one, so the same set of files
 *   can be pulled into every checkout of the project and changes made in one checkout can be pushed
 *   back and picked up by the others.
 *
 *   Terminology used throughout this module and the `proj` CLI:
 *
 *   - **Proj-origin repo** — the central repository project files are synced through.
 *   - **User repo** — a normal, user-created git repository that has a proj-clone repo initialized in
 *       it.
 *   - **Proj-clone repo** (also "proj-cloned repo") — clone of the proj-origin repo living inside the
 *       user repo. It shares the user repo's working tree but keeps its own git dir, so the same
 *       files can be tracked by both repos independently.
 *
 *   Optional actions (confirming a pull/push, launching the GUI, excluding files) are each gated by a
 *   caller-supplied decision: a fixed boolean, or a callback the library invokes with the prompt it
 *   dictates for that decision (the `proj` CLI answers it on the terminal).
 */

import { filterNonNull, mapAsync } from "@sergei-dyshel/typescript/array";
import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { LoggableError } from "@sergei-dyshel/typescript/error";
import { zod } from "@sergei-dyshel/typescript/zod";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { getConfig, property, section } from "./config";
import { exists, isFile, rimraf } from "./filesystem";
import { Git } from "./git";
import { ModuleLogger } from "./logging";
import { absPath } from "./path";
import type { Command } from "./runner";

const logger = new ModuleLogger({ name: "proj" });

export const projConfigSpec = section({
  proj: section({
    guiCmd: property({
      schema: zod.union([zod.string(), zod.array(zod.string())]),
      description: "path to GUI tool to use",
    }),
    guiCommitMsgFile: property({
      schema: zod.string(),
      description:
        "file in proj-clone git dir to seed with default commit message before launching GUI" +
        " (e.g. GIT_COLA_MSG for git-cola)",
    }),
  }),
});

const config = getConfig(projConfigSpec).proj;

export class Proj {
  /** Git directory of the proj-clone repo, relative to the user repo root. */
  static readonly GIT_DIR = ".q-proj.git";

  /** Branch used in both proj-origin and proj-clone repos. */
  static readonly BRANCH = Git.MASTER;

  /** User repo root, i.e. the directory containing the proj-clone git dir. Always absolute. */
  readonly root: string;

  /** Git directory of the proj-clone repo. Always absolute. */
  readonly gitDir: string;

  /** Git instance for the proj-clone repo. */
  readonly git: Git.Instance;

  /** Options given at construction, used as defaults for all methods. */
  readonly options: Proj.Options;

  constructor(options?: Proj.Options) {
    this.options = options ?? {};
    this.root = absPath(options?.root ?? process.cwd());
    this.gitDir = join(this.root, Proj.GIT_DIR);
    // Absolute paths make all git commands independent of current directory
    // Running in the root (`git -C`) makes
    // git interpret and print paths relative to it, instead of the (arbitrary) current directory.
    this.git = new Git.Instance({
      cwd: this.root,
      gitDir: this.gitDir,
      workTree: this.root,
      // distinguish git commands for proj repo
      log: { prefix: "+ [proj] ", logger },
    });
  }

  /**
   * Initialize proj-origin repository in given (or current) directory.
   */
  static async initOrigin(directory?: string, options?: Pick<Proj.Options, "gitVerbose">) {
    const root = absPath(directory ?? process.cwd());
    const git = new Git.Instance({ cwd: root });
    await git.init({
      directory: root,
      template: "",
      initialBranch: this.BRANCH,
      quiet: !options?.gitVerbose,
    });

    // need to have at least one commit in history otherwise some operations may fail
    if ((await git.logParse()).length === 0)
      await git.commit({
        allowEmpty: true,
        message: "First commit",
        quiet: !options?.gitVerbose,
        verbose: options?.gitVerbose,
      });

    // Configures it to accept pushes into the checked out branch, so pushing updates its working
    // tree.
    await git.setConfig("receive.denyNonFastForwards", true);
    await git.setConfig("receive.denyCurrentBranch", "updateInstead");
  }

  /**
   * Find the user repo root in given (or current) directory or its parents.
   */
  static async detect(
    options?: Proj.Options & {
      /** Do not try parents */
      rootOnly?: boolean;
    },
  ): Promise<Proj> {
    const start = absPath(options?.root ?? process.cwd());
    for (let dir = start; ; dir = dirname(dir)) {
      if (await exists(join(dir, this.GIT_DIR))) return new Proj({ ...options, root: dir });
      if (options?.rootOnly || dirname(dir) === dir) break;
    }
    throw new this.NoProjDir(`Proj-clone dir not found in ${start} or its parent directories`);
  }

  /** Whether the proj-clone repo exists. */
  async isCloned() {
    return this.git.isRepoRoot();
  }

  /**
   * Clone proj-origin repository into the user repo.
   *
   * When a proj-clone repo is already present, asks to delete it and clone again.
   */
  async clone(origin: string, options?: Proj.ConfirmOptions & Proj.ExcludeOptions) {
    const opts = this.mergedOptions(options);
    if (await this.isCloned()) {
      await this.proceedOrAbort("Found existing proj-clone git dir, delete and clone again?", opts);
      logger.warn("Deleting previous proj-clone git dir");
      await rimraf(this.gitDir);
    }
    await this.git.init({
      template: "",
      initialBranch: Proj.BRANCH,
      quiet: !opts.gitVerbose,
    });
    // otherwise would be inited by default as bare, due to custom git dir
    await this.git.setConfig("core.bare", false);

    // otherwise `git brach` will fail with `no commit on branch 'master' yet`
    await this.git.commit({
      allowEmpty: true,
      message: "First commit",
      quiet: !opts.gitVerbose,
      verbose: opts.gitVerbose,
    });

    // ignore all files such that git status will only show modified tracked files
    // empty template means info dir is not created by init
    await mkdir(join(this.gitDir, "info"), { recursive: true });
    await writeFile(join(this.gitDir, "info", "exclude"), "*\n");

    // disable hooks from users' global config
    await this.git.setConfig("core.hooksPath", "");

    await this.git.remoteAdd(Git.ORIGIN, origin);
    await this.git.fetch(undefined, { quiet: !opts.gitVerbose });
    await this.git.branch(undefined, {
      setUpstreamTo: Git.origin(Proj.BRANCH),
      quiet: !opts.gitVerbose,
    });

    // (--mixed by default) This will reset commit history upstream's without changing any files
    await this.git.reset([Git.origin(Proj.BRANCH)], { quiet: !opts.gitVerbose });

    // Materialize the files, the reset above only populated the index. Files already present in the
    // working tree are left untouched.
    // Skipping them makes checkout-index exit with 1.
    await this.git.checkoutIndex({
      all: true,
      index: true,
      quiet: true,
      run: { allowedExitCodes: [0, 1] },
    });

    await this.pull({ ...opts, proceed: true });
  }

  /**
   * Pull proj-origin changes, resolving conflicts if the rebase stops on them.
   *
   * Returns true when changes were pulled (or throws when the user declined) and false when the
   * pull was not needed.
   */
  async pull(options?: Proj.ConfirmOptions & Proj.ExcludeOptions) {
    const opts = this.mergedOptions(options);
    await this.git.fetch(undefined, { quiet: !opts.gitVerbose });

    const status = await this.git.statusUpstream();
    if (![Git.StatusUpstream.BEHIND, Git.StatusUpstream.DIVERGED].includes(status!)) {
      logger.info("Pull is not needed");
      // files may still be unexcluded, e.g. when pulled by a previous run
      await this.excludeAll(opts);
      return false;
    }
    const files = await this.remoteChangedFiles();
    this.logFiles("Changes to pull", files);
    await this.proceedOrAbort("Pull changes?", opts);
    logger.info("Pulling changes from origin");
    // conflicts make pull exit non-zero, they are resolved by resolveConflicts below
    // IMPROVE: split to fetch + rebase and check exit code
    await this.git.pull(undefined, {
      rebase: true,
      autostash: true,
      quiet: !opts.gitVerbose,
      run: { check: false },
    });
    await this.resolveConflicts();
    await this.excludeAll(opts);
    return true;
  }

  /**
   * Push local commits to proj-origin.
   *
   * Returns true when changes were pushed (or throws when the user declined) and false when the
   * push was not needed.
   */
  async push(options?: Proj.ConfirmOptions) {
    const opts = this.mergedOptions(options);
    await this.git.fetch(undefined, { quiet: !opts.gitVerbose });

    const status = await this.git.statusUpstream();
    const files = await this.remoteChangedFiles();
    if (status === Git.StatusUpstream.AHEAD && files.length > 0) {
      this.logFiles("Files to push", files);
      await this.proceedOrAbort("Push changes?", opts);
      await this.git.push(undefined, { quiet: !opts.gitVerbose });
      return true;
    }
    if (status === Git.StatusUpstream.DIVERGED && files.length > 0)
      this.logFiles("Need to pull before pushing local changes", files);
    else logger.info("Push is not needed");
    return false;
  }

  /**
   * Resolve conflicts left by an interrupted pull.
   *
   * Runs mergetool on unmerged files and continues the rebase when one is in progress.
   */
  async resolveConflicts() {
    const unmerged = await this.git.lsFiles([], { unmerged: true });
    if (unmerged.length > 0) {
      logger.warn("You have unmerged files (pull conflict?)");
      await this.mergetool();
    } else {
      logger.info("No unmerged files");
    }
    if (await this.git.rebaseInProgress()) await this.git.rebaseDo("continue");
  }

  /**
   * Start tracking files in the proj-clone repo.
   *
   * Added files are left staged, so they can be reviewed and committed (e.g. by {@link runGui}).
   */
  async add(files: readonly string[], options?: Proj.ExcludeOptions) {
    const opts = this.mergedOptions(options);
    const paths = files.map((file) => absPath(file));
    for (const path of paths) {
      if (!(await isFile(path))) throw new Proj.Error(`File ${path} does not exist`);
      if ((await this.git.lsFiles(path)).length > 0)
        throw new Proj.Error(`File ${path} is already tracked by proj-clone repo`);
    }

    await this.excludeFiles(paths, "Exclude the added files in the user repo?", opts);

    // start with clean index so that only the files being added are staged
    await this.git.reset([], { quiet: !opts.gitVerbose });
    await this.git.add(paths, { force: true });
  }

  /**
   * Stage all modifications of tracked files.
   *
   * Everything left uncommitted is assumed to be wanted as is, so staging it keeps it out of the
   * diff shown by {@link runGuiIfNeeded}.
   */
  async stageAll() {
    await this.git.add(undefined, { update: true });
  }

  /** Names of files with uncommitted and unstaged changes. */
  async changedFiles() {
    return this.git.diffNameOnly([]);
  }

  /** Show diff of uncommitted changes. */
  async showDiff() {
    await this.git.diffRaw([], { noPager: true, stat: true });
  }

  /** Files differing between the proj-clone repo and proj-origin. */
  async remoteChangedFiles() {
    return this.git.diffNameOnly([Git.origin(Proj.BRANCH), Proj.BRANCH]);
  }

  /** Files tracked in the proj-clone repo. */
  async lsFiles() {
    return this.git.lsFiles([]);
  }

  /**
   * Exclude the proj-clone git dir and all files it tracks in the enclosing user repo.
   *
   * Files already ignored (e.g. by the user's global gitignore) are left alone. Returns the paths
   * that were newly excluded.
   *
   * Respects decision only when there are files to exclude.
   */
  async excludeAll(options?: Proj.ExcludeOptions) {
    return this.excludeFiles(
      await this.excludeCandidates(),
      "Exclude new proj files in the user repo?",
      options,
    );
  }

  /** Run git mergetool on the proj-clone repo. */
  async mergetool() {
    await this.git.mergetool(undefined, { prompt: false });
  }

  /** Point origin remote to another directory. */
  async setOrigin(directory: string) {
    const dir = absPath(directory);
    const git = new Git.Instance({ cwd: dir });
    if (!(await git.isRepoRoot())) throw new Proj.Error(`Directory ${dir} is not a git repo`);
    await this.git.remoteSetUrl(Git.ORIGIN, dir);
  }

  /** Run arbitrary command with `GIT_DIR` and `GIT_WORK_TREE` set to the proj-clone repo. */
  async runTool(command: readonly string[]) {
    return this.git.runTool([...command]);
  }

  /** Run arbitrary git command in the proj-clone repo. */
  async runGit(args: readonly string[]) {
    return this.git.run([...args], { log: { shouldLog: true } });
  }

  /**
   * Launch GUI/TUI tool to review and commit changes to proj files.
   *
   * The staged/unstaged distinction carries meaning for proj files:
   *
   * - **staged** changes are repo-specific ones that are unique to this user repo and should not be
   *   synchronized.
   * - **unstaged** changes are new edits by the user that need to be reviewed. Accordingly,
   *   everything still uncommitted after the GUI exits is staged, marking it as "not to be
   *   committed".
   */
  async runGui(options?: Proj.ConfirmOptions & Proj.GuiOptions) {
    const opts = this.mergedOptions(options);
    const cmd = opts.guiCmd ?? config.guiCmd;
    if (cmd === undefined) throw new Proj.Error("proj.guiCmd is not configured");
    const msgFile = opts.guiCommitMsgFile ?? config.guiCommitMsgFile;
    if (msgFile) await writeFile(join(this.gitDir, msgFile), "+");
    await this.runTool(normalizeCommand(cmd));

    await this.stageAll();
    await this.push(opts);
  }

  /**
   * Show unreviewed changes to proj files and offer to review them in the GUI tool.
   *
   * Unstaged changes are the ones considered new and unreviewed, see {@link runGui}. Does nothing
   * when there are none.
   */
  async runGuiIfNeeded(options?: Proj.ConfirmOptions & Proj.GuiOptions) {
    const opts = this.mergedOptions(options);
    const files = await this.changedFiles();
    if (files.length === 0) {
      logger.info("No changes");
      return false;
    }
    logger.warn("New changes:");
    await this.showDiff();
    // Refusing the GUI is not an abort: skip launching it and let the surrounding flow continue.
    if (!(await resolveDecision(opts.gui, "Launch GUI to review changes?"))) {
      logger.info("Skipping GUI");
      return false;
    }
    await this.runGui(opts);
    return true;
  }

  /**
   * Full sync flow.
   *
   * The main and default routine which does full cycle of reviewing and synchronizing changes to
   * proj files: resolve conflicts, review changes in GUI, pull, review again, push.
   */
  async sync(options?: Proj.ConfirmOptions & Proj.ExcludeOptions & Proj.GuiOptions) {
    await this.resolveConflicts();
    await this.runGuiIfNeeded(options);
    await this.pull(options);
    await this.resolveConflicts();
    await this.runGuiIfNeeded(options);
    await this.push(options);
  }

  // PRIVATE

  /**
   * Merge per-call options over the instance-wide ones.
   *
   * Call options take precedence, but only where actually given — `undefined` values do not
   * override the instance defaults.
   */
  private mergedOptions<T extends Proj.Options>(options?: T): Proj.Options & T {
    return deepMerge<Proj.Options & T>(this.options as Proj.Options & T, options);
  }

  /** Log a list of files at WARN, one per line, each prepended with a tab. */
  // eslint-disable-next-line class-methods-use-this -- kept next to the methods that call it
  private logFiles(message: string, files: readonly string[]) {
    if (files.length > 0) logger.warn(message + ":\n\t" + files.join("\n\t"));
  }

  /**
   * Abort (throw {@link ProjNs.Aborted}) when the `proceed` decision resolves to false.
   *
   * The prompt describes what is being confirmed and is passed to a decision callback (e.g. a
   * terminal confirmer in the CLI).
   */
  private async proceedOrAbort(prompt: string, options?: Proj.ConfirmOptions) {
    if (!(await resolveDecision(this.mergedOptions(options).proceed, prompt)))
      throw new Proj.Aborted("Aborted by user");
  }

  /**
   * Exclude those of the given paths not yet ignored in the user repo, when the decision wants it.
   *
   * The `exclude` decision is resolved only when some paths are not yet ignored, so a caller's
   * prompt never fires when there is nothing to exclude. Returns the paths that were newly
   * excluded.
   */
  private async excludeFiles(
    candidates: readonly string[],
    prompt: string,
    options?: Proj.ExcludeOptions,
  ) {
    // Resolve which candidates need excluding once, so the exclusion step below does not repeat the
    // user-repo lookup and the "already ignored" check.
    const toExclude = filterNonNull(
      await mapAsync(candidates, async (path) => {
        const user = await this.userRepoNeedingExclude(path);
        return user && { path, user };
      }),
    );
    if (toExclude.length === 0) return [];
    this.logFiles(
      "Proj files not ignored in user repo",
      toExclude.map(({ path }) => path),
    );
    if (!(await resolveDecision(this.mergedOptions(options).exclude, prompt))) return [];
    // Sequential: each appends to the user repo's exclude file.
    const excluded: string[] = [];
    for (const { path, user } of toExclude)
      if (await this.excludeInUserRepo(path, user)) excluded.push(path);
    return excluded;
  }

  /** The proj-clone git dir plus every file it tracks, as absolute paths in the user repo. */
  private async excludeCandidates() {
    const lsFiles = (await this.lsFiles()).map((f) => join(this.root, f));
    return [this.gitDir, ...lsFiles];
  }

  /**
   * The enclosing user repo of the path, but only when the path lives in one and is not yet ignored
   * there — i.e. when it would need excluding. `undefined` otherwise.
   */
  private async userRepoNeedingExclude(path: string) {
    const user = await this.userRepoForPath(path);
    if (!user || (await user.git.isIgnored(path))) return undefined;
    return user;
  }

  /**
   * Make the given user repo ignore the file.
   *
   * The caller has already established the file is in the user repo and not yet ignored (see
   * {@link userRepoNeedingExclude}). Returns whether the file was actually excluded.
   *
   * REFACTOR: take only the root of the user repo, since the method never uses its git instance.
   */
  // eslint-disable-next-line class-methods-use-this -- kept next to the methods that call it
  private async excludeInUserRepo(path: string, user: { root: string; git: Git.Instance }) {
    const relPath = relative(user.root, path);
    const gitDir = join(user.root, Git.DEFAULT_GIT_DIR);
    if (await isFile(gitDir)) {
      logger.warn("Path is git worktree, please ignore it manually", path);
      return false;
    }
    await appendFile(join(gitDir, "info", "exclude"), `/${relPath}\n`);
    return true;
  }

  /** The enclosing user repo of the path (its root and a git instance), or `undefined` when none. */
  // eslint-disable-next-line class-methods-use-this -- kept next to the methods that call it
  private async userRepoForPath(path: string) {
    const root = await userRepoRoot(path);
    return root === undefined ? undefined : { root, git: new Git.Instance({ cwd: root }) };
  }
}

export namespace Proj {
  export class Error extends LoggableError {
    protected static override namePrefix = "Proj.";
  }

  /** Proj-clone git dir not found in current or parent directories. */
  export class NoProjDir extends Error {
    protected static override namePrefix = "Proj.";
  }

  /** The operation was aborted (the `proceed` decision resolved to false). */
  export class Aborted extends Error {
    protected static override namePrefix = "Proj.";
  }

  export interface Options extends ConfirmOptions, ExcludeOptions, GuiOptions {
    /**
     * User repo root, i.e. directory containing the proj-clone git dir.
     *
     * If missing, use current directory. Resolved to absolute path, so later changes of current
     * directory do not affect the instance.
     */
    root?: string;

    /** Verbose output of git commands */
    gitVerbose?: boolean;
  }

  /**
   * A yes/no decision the library needs but does not make itself.
   *
   * Either the answer up front (`true`/`false`), or an async callback the library invokes only when
   * it actually reaches the decision. The callback receives the prompt the library dictates for
   * that decision (e.g. which files are about to be pulled), so a terminal-based caller can show
   * it.
   */
  export type Decision = boolean | ((prompt: string) => Promise<boolean>);

  /** Options overriding the GUI-related config properties. */
  export interface GuiOptions {
    /**
     * Whether to launch the GUI tool to review changes.
     *
     * Resolved only when there are changes to review; defaults to not launching. See
     * {@link ProjNs.Decision}.
     */
    gui?: Decision;

    /** GUI tool to run, overriding {@link config.guiCmd}. */
    guiCmd?: Command;

    /**
     * File in the proj-clone git dir to seed with a default commit message before launching the
     * GUI, overriding {@link config.guiCommitMsgFile}.
     */
    guiCommitMsgFile?: string;
  }

  export interface ConfirmOptions {
    /**
     * Whether to proceed with an operation that changes the repos (pull, push, re-clone).
     */
    proceed?: Decision;
  }

  /** Options for methods that can exclude proj files in the enclosing user repo. */
  export interface ExcludeOptions {
    /**
     * Whether to exclude proj files in the enclosing user repo, so they do not show up as untracked
     * there.
     *
     * Resolved only when some proj files are not yet ignored; defaults to not excluding. See
     * {@link ProjNs.Decision} and {@link ProjNs.Proj.excludeAll}.
     */
    exclude?: Decision;
  }
}

// PRIVATE

// Only used for JSDOC references
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const ProjNs = Proj;

/**
 * Resolve a {@link ProjNs.Decision} to a boolean, defaulting to false when it is not given.
 *
 * A callback is invoked here with the given prompt, so it runs (and prompts) only at the point the
 * decision is actually needed.
 */
async function resolveDecision(decision: Proj.Decision | undefined, prompt: string) {
  if (decision === undefined) return false;
  return typeof decision === "boolean" ? decision : await decision(prompt);
}

/** Root of the user repo the given path belongs to, if any. */
async function userRepoRoot(path: string) {
  try {
    return await Git.RevParse.showToplevel({ cwd: dirname(path) });
  } catch (err) {
    if (err instanceof Git.Error.NotAGitRepo) return undefined;
    throw err;
  }
}

/** Normalize configured command to argv array. */
function normalizeCommand(command: Command) {
  return typeof command === "string" ? [command] : command;
}
