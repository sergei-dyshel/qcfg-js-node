/**
 * @file `proj` CLI — thin wrapper over the {@link Proj} library.
 *
 *   Manages project-local dotfiles and config files that must live inside a project directory but
 *   should not be committed to the project's own repository. See {@link Proj} for terminology.
 */

import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { initCliConfig } from "../lib/cli";
import { optique as opt } from "../lib/optique-ns";
import { Proj } from "../lib/proj";
import { confirm } from "../lib/terminal";

/** Shared by all commands. */
const commonOptions = opt.group(
  "Common options",
  opt.merge(
    opt.verbose(),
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
 * The parsed field is named `proceed` to line up with {@link Proj.ConfirmOptions} for
 * {@link deepMerge}.
 */
const confirmOptions = opt.object({
  proceed: opt.optional(
    opt.negatableFlag(
      { positive: ["-y", "--yes"], negative: ["-n", "--no"] },
      {
        description: opt.dedentMessage`
          Answer yes/no to action confirmation instead of asking.
          When omitted, ask the user.`,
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
 *
 * `gui` is three-way: `--gui` launches, `--no-gui` skips, omitting both asks the user.
 */
const guiOptions = opt.object({
  gui: opt.optional(
    opt.negatableFlag(
      { positive: "--gui", negative: "--no-gui" },
      { description: opt.message`Launch the GUI tool to review changes.` },
    ),
  ),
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

/**
 * Shared by commands that add or materialize proj files in the working tree.
 *
 * When omitted, ask the user when some proj files are not yet ignored.
 */
const excludeOption = opt.object({
  exclude: opt.optional(
    opt.negatableFlag(
      { positive: "--exclude", negative: "--no-exclude" },
      {
        description: opt.dedentMessage`
          Exclude proj files in the enclosing user repo,
          so they do not show up as untracked there`,
      },
    ),
  ),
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
    /**
     * BUG: `proj git --help` passes `--help` to git instead of showing the help of this command,
     * since the capture takes a leading `--help` too. See `Wrapper subcommands` in
     * docs/optique.md.
     */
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
    /**
     * BUG: `proj run --help` runs `--help` as the tool instead of showing the help of this command,
     * since the capture takes a leading `--help` too. See `Wrapper subcommands` in
     * docs/optique.md.
     */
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
  opt.group(
    "Commands",
    opt.or(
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
  ),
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

/**
 * Fallback decisions used when the corresponding flag was not given.
 *
 * Each is interactive confirm function, invoked by the library with the prompt it dictates for that
 * decision.
 */
const decisionConfirms: Proj.ConfirmOptions & Proj.GuiOptions & Proj.ExcludeOptions = {
  proceed: (prompt) => confirm(prompt, { whenNoTTY: false }),
  gui: (prompt) => confirm(prompt, { whenNoTTY: false }),
  exclude: (prompt) => confirm(prompt, { whenNoTTY: false }),
};

/**
 * Fill in the {@link decisionConfirms} for decisions the parsed command left unset.
 *
 * An explicit flag wins; an omitted one keeps the confirm function.
 */
function withDecisionDefaults(command: Partial<Proj.Options>) {
  return deepMerge<Proj.Options>(decisionConfirms, command);
}

async function runCommand(options: Options) {
  // split off the common options, so that only per-command ones are passed to Proj methods
  const { chdir, verbose, ...command } = options;
  // options common to all commands, per-command ones are passed to Proj methods as parsed
  const projOptions: Proj.Options = {
    root: chdir,
    gitVerbose: verbose >= 2,
  };

  // commands not requiring an existing proj-clone repo
  switch (command.action) {
    case "init":
      await Proj.initOrigin(command.directory ?? chdir, projOptions);
      return;
    case "clone":
      await new Proj(projOptions).clone(command.origin, withDecisionDefaults(command));
      return;
    default:
      // handled below, once the proj-clone repo is located
      break;
  }

  // rest of commands operate on existing proj-clone repo, found in current directory or its parents
  const proj = await Proj.detect({ ...projOptions, rootOnly: chdir !== undefined });

  // BUG: on "sync" (default command) in repository without proj-clone, we show confusing error

  switch (command.action) {
    case "sync": {
      // Can not use `command` directly, because of TS error:
      // Type '{ readonly action: "sync"; }' has no properties in common with type 'Options'
      const { action: _action, ...rest } = command;
      await proj.sync(withDecisionDefaults(rest));
      return;
    }
    case "pull":
      /**
       * WithDecisionDefaults must run per command: it merges the runtime-parsed `command` (the
       * typing depends on the switch case) over the confirm fallbacks, so its result is not
       * constant.
       */
      await proj.pull(withDecisionDefaults(command));
      return;
    case "push":
      await proj.push(withDecisionDefaults(command));
      return;
    case "add":
      await proj.add(command.files, withDecisionDefaults(command));
      await proj.runGui(withDecisionDefaults(command));
      return;
    case "gui":
      await proj.runGui(withDecisionDefaults(command));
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
      await proj.excludeAll({ exclude: true });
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
