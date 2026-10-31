/**
 * @file Swiss-army command-line tool for personal Git helpers.
 *
 *   Actions are organized as nested subcommands. Currently implements interactive and non-interactive
 *   commit rewording under the `rebase` subcommand, driven by the adhoc-editor git rebase helpers.
 */

import { initCliConfig } from "../lib/cli";
import { Git } from "../lib/git";
import { optique as opt } from "../lib/optique-ns";

const git = new Git.Instance({ log: { shouldLog: true } });

const rewordCmd = opt.command(
  "reword",
  opt.object({
    action: opt.constant("reword"),
    commit: opt.argument(opt.string({ metavar: "COMMIT" }), {
      description: opt.message`Commit to reword`,
    }),
  }),
  {
    brief: opt.message`Reword commit message in terminal editor`,
    description: opt.dedentMessage`
      Run interactive rebase that opens the normal git editor
      for editing the given commit's message.`,
  },
);

const rewordAppendCmd = opt.command(
  "reword-append",
  opt.object({
    action: opt.constant("rewordAppend"),
    commit: opt.argument(opt.string({ metavar: "COMMIT" }), {
      description: opt.message`Commit to reword`,
    }),
    text: opt.argument(opt.string({ metavar: "TEXT" }), {
      description: opt.message`Text to append to the commit message`,
    }),
  }),
  {
    brief: opt.message`Append text to commit message`,
    description: opt.dedentMessage`
      Non-interactively append given text to the commit's message
      and print the new commit hash.`,
  },
);

const cli = opt.merge(
  opt.verbose(),
  // each group labels the command list of its own help page: `gita --help` and `gita rebase --help`
  opt.group(
    "Commands",
    opt.or(
      opt.command("rebase", opt.group("Commands", opt.or(rewordCmd, rewordAppendCmd)), {
        brief: opt.message`Interactive rebase helpers`,
        usageLine: [{ type: "ellipsis" }],
      }),
    ),
  ),
);

async function main() {
  const options = opt.runProgram(cli, {
    brief: opt.message`Swiss-army tool for Git helpers`,
  });
  opt.configureLogging(options);

  try {
    await initCliConfig();
    switch (options.action) {
      case "reword":
        await reword(options.commit);
        break;
      case "rewordAppend":
        await rewordAppend(options.commit, options.text);
        break;
    }
  } catch (err) {
    opt.handleError(err, options);
  }
}

/**
 * Rewords given commit's message by opening the normal git editor in the terminal.
 */
async function reword(commit: string) {
  const fullHash = await git.revParse(commit, { check: true, verify: true });
  await git.rebaseInteractive(
    (instructions) =>
      instructions.map((instr) =>
        instr.command === Git.Rebase.Command.PICK && fullHash.startsWith(instr.hash)
          ? { ...instr, command: Git.Rebase.Command.REWORD }
          : instr,
      ),
    `${fullHash}^` /* args */,
  );
}

/**
 * Appends text to given commit's message and prints the new commit hash.
 */
async function rewordAppend(commit: string, text: string) {
  // message ends with a newline, so plain concatenation puts the text on a new line
  const newHash = await git.rebaseReword(commit, (message) => message + text);
  console.log(newHash);
}

await main();
