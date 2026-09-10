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
 *   All operations are available non-interactively: methods that would prompt accept a `yes` option
 *   (also settable once per instance), so the whole functionality except launching the GUI tool can
 *   be driven programmatically.
 */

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
import { confirmYesNo } from "./terminal";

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
      initialBranch: Proj.BRANCH,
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
      if (await exists(join(dir, Proj.GIT_DIR))) return new Proj({ ...options, root: dir });
      if (options?.rootOnly || dirname(dir) === dir) break;
    }
    throw new Proj.NoProjDir(`Proj-clone dir not found in ${start} or its parent directories`);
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
      await this.confirmOrAbort("Found existing proj-clone git dir, delete and clone again?", opts);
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

    await this.pull({ ...opts, yes: true });
  }

  /**
   * Pull proj-origin changes, resolving conflicts if the rebase stops on them.
   *
   * Returns true when changes were pulled and false when the pull was not needed. Throws
   * {@link ProjNs.Refused} when there were changes to pull but the user (or the `yes` option)
   * refused.
   */
  async pull(options?: Proj.ConfirmOptions & Proj.ExcludeOptions) {
    const opts = this.mergedOptions(options);
    await this.git.fetch(undefined, { quiet: !opts.gitVerbose });

    const status = await this.git.statusUpstream();
    if (![Git.StatusUpstream.BEHIND, Git.StatusUpstream.DIVERGED].includes(status!)) {
      logger.info("Pull is not needed");
      // files may still be unexcluded, e.g. when pulled by a previous run
      if (opts.exclude) await this.excludeAll();
      return false;
    }
    const files = await this.remoteChangedFiles();
    logger.info("Changes to pull", files);
    const filesStr = ["", ...files].join("\n\t");
    await this.confirmOrAbort(`You have changes to pull:${filesStr}\nProceed?`, opts);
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
    if (opts.exclude) await this.excludeAll();
    return true;
  }

  /**
   * Push local commits to proj-origin.
   *
   * Returns true when changes were pushed and false when the push was not needed. Throws
   * {@link ProjNs.Refused} when there were changes to push but the user (or the `yes` option)
   * refused.
   */
  async push(options?: Proj.ConfirmOptions) {
    const opts = this.mergedOptions(options);
    await this.git.fetch(undefined, { quiet: !opts.gitVerbose });

    const status = await this.git.statusUpstream();
    const files = await this.remoteChangedFiles();
    if (status === Git.StatusUpstream.AHEAD && files.length > 0) {
      logger.info("Files to push", files);
      const filesStr = ["", ...files].join("\n\t");
      await this.confirmOrAbort(`You have changes to push:${filesStr}\nProceed?`, opts);
      await this.git.push(undefined, { quiet: !opts.gitVerbose });
      return true;
    }
    if (status === Git.StatusUpstream.DIVERGED && files.length > 0)
      logger.warn("Can not push local changes, first need to pull", files);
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
   * With `exclude` the files are also excluded in the enclosing user repo. Added files are left
   * staged, so they can be reviewed and committed (e.g. by {@link runGui}).
   */
  async add(files: readonly string[], options?: Proj.ExcludeOptions) {
    const opts = this.mergedOptions(options);
    const paths = files.map((file) => absPath(file));
    for (const path of paths) {
      if (!(await isFile(path))) throw new Proj.Error(`File ${path} does not exist`);
      if ((await this.git.lsFiles(path)).length > 0)
        throw new Proj.Error(`File ${path} is already tracked by proj-clone repo`);
      if (opts.exclude) await this.excludeInUserRepo(path);
    }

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
   */
  async excludeAll() {
    const excluded: string[] = [];
    const lsFiles = (await this.lsFiles()).map((f) => join(this.root, f));
    for (const path of [this.gitDir, ...lsFiles]) {
      if (await this.excludeInUserRepo(path)) excluded.push(path);
    }
    return excluded;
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
    if (!(await this.confirm("Launch GUI?", opts))) {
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

  /**
   * Like {@link confirm}, ask for confirmation, unless the answer is already decided by the `yes`
   * option.
   *
   * Throws {@link ProjNs.Refused} when the operation is refused, either by answering "no" or by
   * `yes` being set to false. Callers therefore only need to handle the confirmed case.
   */
  private async confirmOrAbort(prompt: string, options?: Proj.ConfirmOptions) {
    if (!(await this.confirm(prompt, options))) throw new Proj.Refused(`User refused: ${prompt}`);
  }

  /**
   * Ask for confirmation and return the answer, unless it is already decided by the `yes` option.
   */
  private async confirm(prompt: string, options?: Proj.ConfirmOptions) {
    const yes = this.mergedOptions(options).yes;
    if (yes === undefined && !process.stdout.isTTY) {
      logger.info(`stdout is not a TTY, can not confirm on: ${prompt}`);
      return false;
    }
    return yes ?? (await confirmYesNo(prompt));
  }

  /**
   * Make the enclosing user repo ignore the file, if it does not already.
   *
   * Returns whether the file was newly excluded.
   */
  private async excludeInUserRepo(path: string) {
    const userRepo = await userRepoRoot(path);
    if (!userRepo) return false;
    const userGit = new Git.Instance({ cwd: userRepo });
    if (await userGit.isIgnored(path)) return false;

    const relPath = relative(userRepo, path);

    logger.warn(`File ${relPath} is not ignored in user repo, trying to fix`);
    const gitDir = join(userRepo, Git.DEFAULT_GIT_DIR);
    if (await isFile(gitDir)) {
      logger.warn("You are in worktree, please ignore it manually");
      return false;
    }
    await appendFile(join(gitDir, "info", "exclude"), `/${relPath}\n`);
    return true;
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

  /** Confirmation was refused without asking, i.e. `yes` option was set to false. */
  export class Refused extends Error {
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

  /** Options overriding the GUI-related config properties. */
  export interface GuiOptions {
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
     * Answer to give for confirmations instead of asking the user.
     *
     * Three-way: `true` confirms, `false` refuses (throwing {@link ProjNs.Refused}), `undefined`
     * (the default) asks. When given per call, overrides the instance-wide value.
     */
    yes?: boolean;
  }

  /** Options for methods that can exclude proj files in the enclosing user repo. */
  export interface ExcludeOptions {
    /**
     * Exclude proj files in the enclosing user repo, so they do not show up as untracked there.
     *
     * Off by default. See {@link ProjNs.Proj.excludeAll}.
     *
     * IMPROVE: make this a 3-way boolean. When undefined - ask user.
     */
    exclude?: boolean;
  }
}

// PRIVATE

// Only used for JSDOC references
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const ProjNs = Proj;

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
