import { checkNotNull } from "@sergei-dyshel/typescript/error";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { initCliConfig } from "../../lib/cli";
import * as Config from "../../lib/config";
import { rimraf } from "../../lib/filesystem";
import { Git } from "../../lib/git";
import { RootLogger } from "../../lib/logging";
import {
  allOclifCommands,
  Args,
  argsInput,
  BaseCommandWithVerbosity,
  command,
  type CommandArgs,
  type CommandFlags,
  Flags,
  flagsInput,
  OclifHelp,
  runCli,
} from "../../lib/oclif";
import { absPath } from "../../lib/path";
import { run } from "../../lib/subprocess";
import { confirmYesNo } from "../../lib/terminal";
import { projConfigSpec } from "./common";

export { allOclifCommands, OclifHelp };

const logger = RootLogger.get();

const GIT_DIR = ".q-proj.git";

const config = Config.getConfig(projConfigSpec).proj;

abstract class RootCommand extends BaseCommandWithVerbosity {
  declare protected flags: CommandFlags<typeof RootCommand>;
  declare protected args: CommandArgs<typeof RootCommand>;

  protected cloneGit!: Git.Instance;

  static override baseFlags = flagsInput({
    ...BaseCommandWithVerbosity.baseFlags,
    ...Flags.yes(),
    ...Flags.chdir(),
  });

  override async init() {
    await super.init();
    await initCliConfig();

    if (this.flags.chdir) {
      const dir = absPath(this.flags.chdir);
      if (dir !== process.cwd()) {
        logger.warn(`Changing to ${dir}`);
        process.chdir(dir);
      }
    }
    this.cloneGit = new Git.Instance({ gitDir: GIT_DIR });
  }

  protected async confirm(prompt: string) {
    if (this.flags.yes) return true;
    return await confirmYesNo(prompt);
  }

  protected async pullIfNeeded() {
    await this.cloneGit.fetch(undefined, { quiet: true });

    const status = (await this.cloneGit.statusUpstream())!;
    if (![Git.StatusUpstream.BEHIND, Git.StatusUpstream.DIVERGED].includes(status)) {
      logger.info("Pull is not needed");
      return;
    }
  }

  protected async mergeIfNeeded() {
    const unmerged = await this.cloneGit.lsFiles([], { unmerged: true });
    if (unmerged.length > 0) {
      logger.warn("You have unmerged files (pull conflict?)");
      await this.cloneGit.mergetool(undefined, { prompt: false });
    } else {
      logger.info("No unmerged files");
    }
  }

  protected async runGui(_options?: { yes?: boolean; reset?: boolean }) {
    const cmd = config.gui;
    checkNotNull(cmd, "gui is not configured");
    return run(cmd);
  }
}

@command("init")
export class InitCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof InitCommand>;
  declare protected args: CommandArgs<typeof InitCommand>;

  static override summary = "Initialize origin repo";
  static override description =
    "Initialize git origin repository in current directory or configure existing repository.";

  static override args = argsInput({
    directory: Args.string({
      description: "Directory to create and initialize. By default uses current directory.",
    }),
  });

  override async run(): Promise<any> {
    const git = new Git.Instance();
    await git.init({ directory: this.args.directory, template: "", quiet: true });
    if (this.args.directory) process.chdir(this.args.directory);

    // need to have at least one commit in history otherwise some operations may fail
    if ((await git.logParse()).length === 0)
      await git.commit({ allowEmpty: true, message: "First commit", quiet: true });

    await git.setConfig("receive.denyNonFastForwards", true);
    await git.setConfig("receive.denyCurrentBranch", "updateInstead");
  }
}

@command("clone")
export class CloneCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof CloneCommand>;
  declare protected args: CommandArgs<typeof CloneCommand>;

  static override summary = "Clone origin repo";
  static override description =
    "Clone origin repository to current directory. " +
    "If clone already present, delete it and create a new one.";

  static override flags = flagsInput({
    ...Flags.force({ summary: "Delete and clone again if clone git directory already present" }),
  });

  static override args = argsInput({
    origin: Args.string({
      description: "Path to origin repository, either local path or git URL",
      required: true,
    }),
  });

  override async run(): Promise<any> {
    if (await this.cloneGit.isRepoRoot()) {
      if (!this.flags.force) throw new Error("Found existing clone git dir");
      logger.warn("Deleting previous clone git dir");
      await rimraf(GIT_DIR);
    }
    await this.cloneGit.init({ template: "", quiet: true });
    // will be inited by default as bare, due to custom git dir
    await this.cloneGit.setConfig("core.bare", false);
    await this.cloneGit.commit({ allowEmpty: true, message: "First commit", quiet: true });

    // ignore all files such that git status will only show modified tracked files
    await writeFile(join(GIT_DIR, "info", "exclude"), "*\n");

    await this.cloneGit.remoteAdd(Git.ORIGIN, this.args.origin);
    await this.cloneGit.fetch(undefined, { quiet: true });
    await this.cloneGit.branch(undefined, { setUpstreamTo: Git.origin(Git.MASTER), quiet: true });

    // disable hooks from users' global config
    await this.cloneGit.setConfig("core.hooksPath", "");
  }
}

@command("status")
export class StatusCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof StatusCommand>;
  declare protected args: CommandArgs<typeof StatusCommand>;

  static override summary = "Show status";
  static override description = "Show current status";

  override async run(): Promise<any> {
    logger.warn("some log", GIT_DIR);
    const confirmed = await this.confirm("Are you sure? ");
    logger.warn(`Confirmed : ${confirmed}`);
  }
}

void runCli(import.meta.filename, import.meta.dirname, {
  description: "proj - project dotfiles and config files manager",
});
