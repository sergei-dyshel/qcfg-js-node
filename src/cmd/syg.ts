import { dedent } from "@sergei-dyshel/typescript/string";
import { Ssh } from "../lib";
import { asyncRetry } from "../lib/async";
import { initCliConfig } from "../lib/cli";
import { RootLogger } from "../lib/logging";
import {
  allOclifCommands,
  Args,
  argsInput,
  BaseCommandWithVerbosity,
  command,
  type CommandArgs,
  type CommandFlags,
  exactlyOne,
  Flags,
  flagsInput,
  mutuallyExclusive,
  OclifHelp,
  restArgs,
  runCli,
} from "../lib/oclif";
import { Syg } from "../lib/syg";
export { allOclifCommands, OclifHelp };

const logger = RootLogger.get();

const commonFlags = flagsInput({
  cwd: Flags.string({ char: "C", summary: "Change to directory" }),
});

/**
 * Base for all commands except for `init`.
 */
abstract class RootCommand extends BaseCommandWithVerbosity {
  declare protected flags: CommandFlags<typeof RootCommand>;
  declare protected args: CommandArgs<typeof RootCommand>;
  syg!: Syg;

  static override baseFlags = flagsInput({
    ...BaseCommandWithVerbosity.baseFlags,
    ...commonFlags,
    rootOnly: Flags.boolean({
      summary:
        "Require command to be run from in Syg directory root." +
        " Otherwise can be run in nested directories too.",
    }),
    silent: Flags.boolean({
      summary: "Do not fail if not in Syg directory, just silently exit",
      char: "S",
    }),
  });

  public override async init() {
    await super.init();
    await initCliConfig();

    try {
      this.syg = await Syg.detect({
        cwd: this.flags.cwd,
        rootOnly: this.flags.rootOnly,
        gitVerbose: (this.flags.verbose ?? 0) >= 2,
      });
    } catch (err) {
      if (this.flags.silent && err instanceof Syg.NoSygDir) this.exit(0);
      throw err;
    }
  }
}

@command("init")
export class InitCommand extends BaseCommandWithVerbosity {
  declare protected flags: CommandFlags<typeof InitCommand>;
  declare protected args: CommandArgs<typeof InitCommand>;

  static override summary = "Init syg in current directory";
  static override flags = flagsInput({
    ...commonFlags,
    ...Flags.force({ summary: "Recreate syg dir" }),
  });

  override async run() {
    const syg = new Syg({ cwd: this.flags.cwd });
    await syg.init({ force: this.flags.force });
  }
}

@command(["remote", "add"])
export class RemoteAddCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteAddCommand>;
  declare protected args: CommandArgs<typeof RemoteAddCommand>;

  static override summary = "Add remote";
  static override description = "Add remote, optionally set it as default ans setup";

  static override flags = flagsInput({
    setDefault: Flags.boolean({
      char: "d",
      summary: "Set remote as default",
    }),
    setup: Flags.boolean({
      char: "s",
      summary: "Setup remote",
      default: true,
      allowNo: true,
    }),
    force: Flags.boolean({
      char: "f",
      summary: "Overwrite remote if it already exists",
    }),
  });

  static override args = argsInput({
    name: Args.string({
      description: "Remote name",
      required: true,
    }),
    host: Args.string({
      description: "Remote hostname",
    }),
    directory: Args.string({
      description: "Remote directory. If empty, use current directory",
    }),
  });

  override async run() {
    await this.syg.addRemote(
      this.args.name,
      // Allow omitting hostname
      this.args.directory ? this.args.host : this.args.name,
      this.args.directory ?? this.args.host,
      {
        setDefault: this.flags.setDefault,
        setup: this.flags.setup,
        force: this.flags.force,
      },
    );
  }
}

@command(["remote", "delete"])
export class RemoteDeleteCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteDeleteCommand>;
  declare protected args: CommandArgs<typeof RemoteDeleteCommand>;

  static override summary = "Delete remote";

  static override strict = false;
  static override aliases = ["remote:remove"];

  static override args = argsInput({
    remotes: Args.string({
      summary: "Remotes to remove",
      required: true,
    }),
  });

  override async run() {
    for (const remote of this.argv) {
      await this.syg.removeRemote(remote);
    }
  }
}

@command(["remote", "set-default"])
export class RemoteSetDefaultCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteSetDefaultCommand>;
  declare protected args: CommandArgs<typeof RemoteSetDefaultCommand>;

  static override summary = "Set remote as default";

  static override args = argsInput({
    name: Args.string({
      description: "Remote name",
      required: true,
    }),
  });

  override async run() {
    await this.syg.setDefaultRemote(this.args.name);
  }
}

@command(["remote", "setup"])
export class RemoteSetupCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteSetupCommand>;
  declare protected args: CommandArgs<typeof RemoteSetupCommand>;

  static override summary = "Setup remote";

  static override args = argsInput({
    remote: Args.string({
      description: "Remote name. When omitted, setup default remote.",
    }),
  });

  override async run() {
    await this.syg.setupRemote(this.args.remote);
  }
}

@command(["remote", "list"])
export class RemoteListCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteListCommand>;
  declare protected args: CommandArgs<typeof RemoteListCommand>;

  static override summary = "List remotes";
  static override aliases = ["remote:ls"];

  override async run() {
    const remotes = await this.syg.getRemotes();
    for (const info of Object.values(remotes)) {
      const parts = [info.name, `${info.host}:${info.directory}`];
      if (info.isDefault) parts.push("(default)");
      const line = parts.join("\t");
      console.log(line);
    }
  }
}

@command(["remote", "rename"])
export class RemoteRenameCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteRenameCommand>;
  declare protected args: CommandArgs<typeof RemoteRenameCommand>;

  static override summary = "Rename remote";
  static override description = "Rename remote and preserve default flag";

  static override args = argsInput({
    oldName: Args.string({
      description: "Old remote name",
      required: true,
    }),
    newName: Args.string({
      description: "New remote name",
      required: true,
    }),
  });

  override async run() {
    await this.syg.renameRemote(this.args.oldName, this.args.newName);
  }
}

@command(["remote", "dump"])
export class RemoteDumpCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RemoteDumpCommand>;
  declare protected args: CommandArgs<typeof RemoteDumpCommand>;

  static override aliases = ["remote", "dump"];
  static override summary = "Dump information about remote";

  static override flags = flagsInput({
    ...mutuallyExclusive({
      remote: Flags.string({
        summary: "Remote name",
        description: "If not given, dump default remote",
        char: "r",
        exclusive: ["all"],
      }),
      all: Flags.boolean({
        summary: "Dump all remotes",
        char: "a",
        exclusive: ["remote"],
      }),
    }),
    ...exactlyOne(
      flagsInput({
        host: Flags.boolean({
          summary: "Dump remote hostname",
          char: "H",
          exactlyOne: ["host", "url", "directory"],
        }),
        url: Flags.boolean({
          summary: "Dump remote URL",
          char: "U",
          exactlyOne: ["host", "url", "directory"],
        }),
        directory: Flags.boolean({
          summary: "Dump remote directory",
          char: "D",
          exactlyOne: ["host", "url", "directory"],
        }),
      }),
    ),
  });

  override async run() {
    const remotes = this.flags.all
      ? Object.values(await this.syg.getRemotes())
      : [await this.syg.getRemoteInfo(this.flags.remote)];
    for (const remote of remotes) {
      if (this.flags.host) console.log(remote.host);
      if (this.flags.url) console.log(remote.sshPath);
      if (this.flags.directory) console.log(remote.directory);
    }
  }
}

@command("sync")
export class SyncCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof SyncCommand>;
  declare protected args: CommandArgs<typeof SyncCommand>;

  static override summary = "Sync remote(s)";

  static override strict = false;

  static override flags = flagsInput({
    path: Flags.string({
      char: "p",
      description: "Paths to sync",
      multiple: true,
      multipleNonGreedy: true,
    }),

    untracked: Flags.boolean({
      summary: "Clean untracked files on remote after the sync",
      char: "u",
    }),

    force: Flags.boolean({
      summary: "Force push even if there are no changes",
      char: "f",
    }),
  });

  static override args = argsInput({
    remotes: Args.string({
      summary: "Remote names to sync. If omited, sync default remote",
    }),
  });

  override async run() {
    const updated = await this.syg.sync({
      remotes: this.argv,
      pathspecs: this.flags.path,
      cleanUntracked: this.flags.untracked,
      forcePush: this.flags.force,
    });
    if (!updated) logger.warn("No remotes were updated");
  }
}

@command("ignore")
export class IgnoreCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof IgnoreCommand>;
  declare protected args: CommandArgs<typeof IgnoreCommand>;

  static override summary = "Ignore file(s)";
  static override description = dedent`
    Remote file from syg sync set, i.e. stop synchronizing it with sync command.
    Adds path(s) to ${Syg.IGNORE_FILE} file.
    `;
  static override strict = false;

  static override args = argsInput({
    paths: Args.string({
      description: "Path(s) to ignore",
    }),
  });

  override async run() {
    await this.syg.ignore(this.argv);
  }
}

@command("git")
export class GitCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof GitCommand>;
  declare protected args: CommandArgs<typeof GitCommand>;

  static override summary = "Run arbitrary git command in syg git repo";
  static override description = dedent`
    Properly adds --git-dir and --work-tree options to command.
  `;
  static override args = restArgs();

  override async run() {
    const result = await this.syg.sygGit.run(this.argv, { log: { shouldLog: true } });
    process.exitCode = result.exitCode ?? 0;
  }
}

@command("tool")
export class ToolCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof ToolCommand>;
  declare protected args: CommandArgs<typeof ToolCommand>;

  static override summary = "Run arbitrary git related tool in syg git repo";
  static override description = dedent`
    Properly sets environment variables GIT_DIR and GIT_WORK_TREE.
  `;
  static override args = restArgs();

  override async run() {
    const result = await this.syg.sygGit.runTool(this.argv);
    process.exitCode = result.exitCode ?? 0;
  }
}

@command("exec")
export class ExecCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof ExecCommand>;
  declare protected args: CommandArgs<typeof ExecCommand>;

  static override summary = "Execute shell command on remote";

  static override args = restArgs({ name: "CMD", required: true });
  static override flags = flagsInput({
    remote: Flags.string({
      summary: "Remote name",
      char: "r",
    }),
    wait: Flags.boolean({
      summary: "Wait for remote to be SSH-able",
      char: "w",
    }),
  });

  override async run() {
    const ssh = await this.syg.remoteSsh(this.flags.remote);
    if (this.flags.wait) {
      await asyncRetry(() => Ssh.ping(ssh.host, { check: true }), {
        backoffFactor: 2,
        maxDelayMs: 15000,
      });
    }
    const result = await ssh.run(this.argv, {
      source: Syg.config.execSource,
      // execute commands with exec syscall
      // TODO: fix native exec
      // runner: nativeExecRunner,
    });
    process.exitCode = result.exitCode ?? 0;
  }
}

@command("rsync")
export class RsyncCommand extends RootCommand {
  declare protected flags: CommandFlags<typeof RsyncCommand>;
  declare protected args: CommandArgs<typeof RsyncCommand>;

  static override strict = false;
  static override summary = "Upload/download files to remote using rsync";
  static override args = argsInput({
    files: Args.string({
      summary: "File names to upload/download",
    }),
  });

  static override flags = flagsInput({
    remotes: Flags.string({
      summary: "Remotes to sync. If omited, sync default remote",
      char: "r",
      multiple: true,
      multipleNonGreedy: true,
    }),
    update: Flags.boolean({
      char: "u",
      summary: "Only update old files",
    }),
    existing: Flags.boolean({
      char: "E",
      summary: "Only update existing files",
    }),
    download: Flags.boolean({
      char: "d",
      summary: "Download files (by default uploads)",
    }),
    copyLinks: Flags.boolean({
      char: "L",
      summary: "Followsymlinks",
    }),
    include: Flags.string({
      char: "i",
      summary: "Include files matching pattern",
      multiple: true,
      multipleNonGreedy: true,
    }),
    exclude: Flags.string({
      char: "e",
      summary: "Exclude files matching pattern",
      multiple: true,
      multipleNonGreedy: true,
    }),
    src: Flags.string({
      char: "S",
      summary: "Source directory relative to remote root",
    }),
    dst: Flags.string({
      char: "D",
      summary: "Source directory relative to remote root",
    }),
    names: Flags.boolean({
      char: "n",
      summary: "Print names of updated files",
    }),
    progress: Flags.boolean({
      char: "p",
      summary: "Show progress during transfer",
    }),
    stats: Flags.boolean({
      char: "s",
      summary: "Show stats in the end of transfer",
    }),
  });

  override async run() {
    await this.syg.rsync({ ...this.flags, verbose: false, files: this.argv });
  }
}

void runCli(import.meta.filename, import.meta.dirname, {
  description: "Syg, synced git",
  defaultCommand: SyncCommand,
  topics: {
    remote: {
      description: "Operations with remotes",
    },
  },
});
