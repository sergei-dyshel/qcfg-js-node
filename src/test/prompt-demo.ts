/**
 * @file Interactive demo of the terminal prompts, asked with the library given as argument.
 *
 *   A menu built with {@link select} picks the prompt to demonstrate, one entry per variant of
 *   {@link confirm}, and a number given as the second argument runs that entry directly. Pressing
 *   Ctrl-C (or Esc, with Clack), or sending SIGINT or SIGTERM to the PID printed at start, cancels
 *   the open prompt and ends the demo with the cancellation reported as a warning. Without a
 *   terminal every prompt returns its default answer, so the demo runs the first entry once.
 */

import { check } from "@sergei-dyshel/typescript/error";
import { bright, green } from "../lib/ansi-color";
import { optique as opt } from "../lib/optique-ns";
import { OnTerminate } from "../lib/process";
import { confirm, Library, isTTY, select } from "../lib/terminal";

type ConfirmOptions = Parameters<typeof confirm>[1];

/** Menu entries, each demonstrating one prompt variant with the library it is given. */
const demos: {
  label: string;
  hint: string;
  run: (library: Library) => Promise<void>;
  clackOnly?: boolean;
}[] = [
  { label: "confirm", hint: "answer no on Enter", run: confirmDemo("Proceed?") },
  {
    label: "confirm with default",
    hint: "answer yes on Enter",
    run: confirmDemo("Proceed?", { default: true }),
  },
  {
    label: "confirm with labels",
    hint: "custom labels for the answers",
    run: confirmDemo("Deploy to production?", { yes: "Deploy", no: "Abort" }),
  },
  {
    label: "confirm vertical",
    hint: "answers listed vertically, Clack only",
    run: confirmDemo("Proceed?", { clack: { vertical: true } }),
    clackOnly: true,
  },
];

const cli = opt.merge(
  opt.verbose(),
  opt.object({
    library: opt.argument(opt.choice(Object.values(Library), { metavar: "LIBRARY" }), {
      description: opt.message`Prompt library to ask every prompt with.`,
    }),
    demo: opt.optional(
      opt.argument(opt.integer({ min: 1, max: demos.length, metavar: "NUMBER" }), {
        description: opt.message`Number of the menu entry to run directly, without the menu.`,
      }),
    ),
  }),
);

/**
 * Run the demonstrated prompts with the menu, or the menu entry given by number.
 */
async function main() {
  const options = opt.runProgram(cli, { brief: opt.message`Demonstrate the terminal prompts` });
  opt.configureLogging(options);
  const { library } = options;

  try {
    // as in a CLI, so that the demo shows a signal cancelling the prompt and not the process
    OnTerminate.install();
    console.log(bright(`Prompts demo with ${library}, PID ${process.pid}`));
    const choices = demos.map((demo, index) => ({
      label: `${index + 1}. ${demo.label}`,
      hint: demo.hint,
      value: demo,
      disabled: demo.clackOnly === true && library !== Library.CLACK,
    }));

    if (options.demo !== undefined) {
      const choice = choices[options.demo - 1];
      check(!choice.disabled, `Menu entry ${options.demo} is not available with ${library}`);
      await choice.value.run(library);
      return;
    }

    let lastRun: (typeof demos)[number] | undefined;
    for (;;) {
      const demo = await select("Pick a prompt to demonstrate", choices, {
        default: lastRun,
        whenNoTTY: demos[0],
        library,
      });
      lastRun = demo;
      await demo.run(library);
      // without a terminal the menu picks the same entry every time
      if (!isTTY()) return;
    }
  } catch (err) {
    opt.handleError(err, options);
  }
}

/**
 * Build a menu entry action asking a confirm question, answered by its default without a terminal.
 */
function confirmDemo(message: string, options?: ConfirmOptions) {
  return async (library: Library) => {
    const answer = await confirm(message, {
      ...options,
      whenNoTTY: options?.default ?? false,
      library,
    });
    console.log(green(`Answer: ${answer}`));
  };
}

await main();
