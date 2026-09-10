/**
 * @file `proj` CLI — thin wrapper over the {@link Proj} library.
 *
 *   Manages project-local dotfiles and config files that must live inside a project directory but
 *   should not be committed to the project's own repository. See {@link Proj} for terminology.
 */

import { initCliConfig } from "../lib/cli";
import { optique as opt } from "../lib/optique-ns";
import { Proj } from "../lib/proj";

/** Shared by all commands. */
const commonOptions = opt.group(
  "Common options",
  opt.merge(
    opt.verbose,
    opt.object({
      chdir: opt.optional(
        opt.option("-C", "--chdir", opt.string({ metavar: "CHDIR" }), {
          description: opt.dedentMessage`
            Use directory as user repo root,
            instead of searching in current directory and its parents`,
        }),
      ),
    }),
  ),
);

/**
 * Shared by commands that ask for confirmation.
 *
 * Three-way: `--yes` confirms, `--no` refuses (exiting non-zero), omitting both asks the user.
 */
const confirmOptions = opt.object({
  yes: opt.optional(
    opt.negatableFlag(
      { positive: ["-y", "--yes"], negative: ["-n", "--no"] },
      {
        description: opt.message`Answer yes/no to all confirmations instead of asking`,
      },
    ),
  ),
});

const initCmd = opt.command(
  "init",
  opt.object({
    action: opt.constant("init"),
    directory: opt.optional(
      opt.argument(opt.string({ metavar: "DIRECTORY" }), {
        description: opt.dedentMessage`
          Directory to create and initialize.
          By default uses current directory.`,
      }),
    ),
  }),
  {
    brief: opt.message`Initialize proj-origin repo`,
    description: opt.dedentMessage`
      Initialize proj-origin repository in current directory
      or configure existing repository.`,
  },
);

/**
 * Shared by commands that run the GUI tool, overriding the `proj.gui*` config properties.
 */
const guiOptions = opt.object({
  guiCmd: opt.optional(
    opt.option("--gui-cmd", opt.string({ metavar: "COMMAND" }), {
      description: opt.message`GUI tool to run, overriding the proj.guiCmd config property`,
    }),
  ),
  guiCommitMsgFile: opt.optional(
    opt.option("--gui-commit-msg-file", opt.string({ metavar: "FILE" }), {
      description: opt.dedentMessage`
        File in proj-clone git dir seeded with a default commit message,
        overriding the proj.guiCommitMsgFile config property`,
    }),
  ),
});

/** Shared by commands that add or materialize proj files in the working tree. */
const excludeOption = opt.object({
  exclude: opt.option("--exclude", {
    description: opt.dedentMessage`
      Exclude proj files in the enclosing user repo,
      so they do not show up as untracked there`,
  }),
});

const cloneCmd = opt.command(
  "clone",
  opt.merge(
    opt.object({
      action: opt.constant("clone"),
      origin: opt.argument(opt.string({ metavar: "ORIGIN" }), {
        description: opt.message`Path to proj-origin repository, either local path or git URL`,
      }),
    }),
    excludeOption,
    confirmOptions,
  ),
  {
    brief: opt.message`Clone proj-origin repo`,
    description: opt.dedentMessage`
      Clone proj-origin repository into the user repo.
      If proj-clone already present, ask to delete it and create a new one.`,
  },
);

const pullCmd = opt.command(
  "pull",
  opt.merge(opt.object({ action: opt.constant("pull") }), excludeOption, confirmOptions),
  { brief: opt.message`Pull proj-origin changes` },
);

const pushCmd = opt.command(
  "push",
  opt.merge(opt.object({ action: opt.constant("push") }), confirmOptions),
  { brief: opt.message`Push local changes to proj-origin` },
);

const syncCmd = opt.command(
  "sync",
  opt.merge(
    opt.object({ action: opt.constant("sync") }),
    excludeOption,
    confirmOptions,
    guiOptions,
  ),
  {
    brief: opt.message`Synchronize proj files with proj-origin repo`,
    description: opt.dedentMessage`
      Full cycle: resolve pending conflicts, review local changes in the GUI tool,
      pull proj-origin changes, review again and push.`,
  },
);

const addCmd = opt.command(
  "add",
  opt.merge(
    opt.object({
      action: opt.constant("add"),
      files: opt.multiple(
        opt.argument(opt.path({ metavar: "FILE" }), { description: opt.message`Files to add` }),
        { min: 1 },
      ),
    }),
    excludeOption,
    confirmOptions,
    guiOptions,
  ),
  {
    brief: opt.message`Add files to proj-clone repo`,
    description: opt.dedentMessage`
      Start tracking files in the proj-clone repo,
      then review and commit them in the GUI tool.`,
  },
);

const guiCmd = opt.command(
  "gui",
  opt.merge(opt.object({ action: opt.constant("gui") }), confirmOptions, guiOptions),
  { brief: opt.message`Run GUI tool on proj-clone repo` },
);

const mergetoolCmd = opt.command("mt", opt.object({ action: opt.constant("mt") }), {
  brief: opt.message`Run mergetool on proj-clone repo`,
});

const lsCmd = opt.command("ls", opt.object({ action: opt.constant("ls") }), {
  brief: opt.message`List files tracked in proj-clone repo`,
});

const diffCmd = opt.command("diff", opt.object({ action: opt.constant("diff") }), {
  brief: opt.message`Show diff of changed files`,
});

const excludeCmd = opt.command("exclude", opt.object({ action: opt.constant("exclude") }), {
  brief: opt.message`Exclude proj files in user repo`,
  description: opt.dedentMessage`
    Exclude the proj-clone git dir and all tracked files in the user git repo,
    so they do not show up as untracked there.`,
});

const gitCmd = opt.command(
  "git",
  opt.object({
    action: opt.constant("git"),
    // captures all remaining tokens, so global options must precede the subcommand
    args: opt.passThrough({ format: "greedy" }),
  }),
  {
    brief: opt.message`Run arbitrary git command in proj-clone repo`,
    description: opt.message`Properly adds --git-dir and --work-tree options to command.`,
    usageLine: [{ type: "ellipsis" }],
  },
);

const runCmd = opt.command(
  "run",
  opt.object({
    action: opt.constant("run"),
    // captures all remaining tokens, so global options must precede the subcommand
    args: opt.passThrough({ format: "greedy" }),
  }),
  {
    brief: opt.message`Run arbitrary git related tool in proj-clone repo`,
    description: opt.message`Properly sets environment variables GIT_DIR and GIT_WORK_TREE.`,
    usageLine: [{ type: "ellipsis" }],
  },
);

const setOriginCmd = opt.command(
  "set-origin",
  opt.object({
    action: opt.constant("setOrigin"),
    directory: opt.argument(opt.string({ metavar: "DIRECTORY" }), {
      description: opt.message`New proj-origin repository directory`,
    }),
  }),
  { brief: opt.message`Set proj-origin repo path to new directory` },
);

const cli = opt.merge(
  commonOptions,
  opt.object("Commands", {
    command: opt.or(
      initCmd,
      cloneCmd,
      pullCmd,
      pushCmd,
      syncCmd,
      addCmd,
      guiCmd,
      mergetoolCmd,
      lsCmd,
      diffCmd,
      excludeCmd,
      gitCmd,
      runCmd,
      setOriginCmd,
      // Default when no subcommand is given: runs "sync" with default options. Must stay a
      // top-level branch built purely of opt.constant — only such a branch qualifies as optique's
      // zero-consumed fallback on empty input, so it can not carry sync's options.
      opt.object({ action: opt.constant("sync") }),
    ),
  }),
);

type Options = opt.InferValue<typeof cli>;

async function main() {
  const options = opt.runProgram(cli, {
    brief: opt.message`Project dotfiles and config files manager`,
    description: opt.message`When no command is given, runs the "sync" command.`,
  });
  opt.configureLogging(options);

  try {
    await initCliConfig();
    await runCommand(options);
  } catch (err) {
    opt.handleError(err, options);
  }
}

// PRIVATE

async function runCommand(options: Options) {
  const command = options.command;
  // options common to all commands, per-command ones are passed to Proj methods as parsed
  const projOptions: Proj.Options = {
    root: options.chdir,
    gitVerbose: options.verbose >= 2,
  };

  // commands not requiring an existing proj-clone repo
  switch (command.action) {
    case "init":
      await Proj.initOrigin(command.directory ?? options.chdir, projOptions);
      return;
    case "clone":
      await new Proj(projOptions).clone(command.origin, command);
      return;
    default:
      // handled below, once the proj-clone repo is located
      break;
  }

  // rest of commands operate on existing proj-clone repo, found in current directory or its parents
  const proj = await Proj.detect({ ...projOptions, rootOnly: options.chdir !== undefined });

  // BUG: on "sync" (default command) in repository without proj-clone, we show confusing error

  switch (command.action) {
    case "sync": {
      // Strip the discriminator: the option-less default branch has only `action`, so passing it
      // whole trips a weak-type check. Dropping it leaves the sync options (absent for the default
      // branch, which then falls back to sync's defaults).
      const { action: _action, ...syncOptions } = command;
      await proj.sync(syncOptions);
      return;
    }
    case "pull":
      await proj.pull(command);
      return;
    case "push":
      await proj.push(command);
      return;
    case "add":
      await proj.add(command.files, command);
      await proj.runGui(command);
      return;
    case "gui":
      await proj.runGui(command);
      return;
    case "mt":
      await proj.mergetool();
      return;
    case "ls":
      for (const file of await proj.lsFiles()) console.log(file);
      return;
    case "diff":
      await proj.showDiff();
      return;
    case "exclude":
      await proj.excludeAll();
      return;
    case "git": {
      const result = await proj.runGit(command.args);
      process.exitCode = result.exitCode ?? 0;
      return;
    }
    case "run": {
      const result = await proj.runTool(command.args);
      process.exitCode = result.exitCode ?? 0;
      return;
    }
    case "setOrigin":
      await proj.setOrigin(command.directory);
      return;
  }
}

await main();
