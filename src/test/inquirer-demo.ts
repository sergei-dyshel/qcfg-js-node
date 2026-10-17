/**
 * @file Interactive demo of the Inquirer prompts, one menu entry per prompt or usage pattern.
 */

import { abortSignalContext } from "../lib";
import { bright, green, magenta, underline, yellow } from "../lib/ansi-color";
import { Inquirer } from "../lib/terminal";

type Demo = () => Promise<void>;

const fruits = ["apple", "banana", "cherry", "grape", "lemon", "mango", "orange", "peach"];

const demos: { name: string; description: string; value: Demo }[] = [
  {
    name: "input",
    description: "single-line input with default, validation and answer transformer",
    value: async () =>
      report(
        await Inquirer.input({
          message: "What is your name?",
          default: "John Doe",
          validate: (value) => value.length >= 2 || "At least 2 characters",
          transformer: (value, { isFinal }) => (isFinal ? underline(value) : value),
        }),
      ),
  },
  {
    name: "number",
    description: "numeric input with range and step validation",
    value: async () =>
      report(await Inquirer.number({ message: "How old are you?", min: 0, max: 150, default: 30 })),
  },
  {
    name: "password",
    description: "masked input, Ctrl+T reveals it",
    value: async () =>
      report(
        await Inquirer.password({
          message: "Enter a password",
          mask: "*",
          validate: (value) => value.length >= 4 || "At least 4 characters",
        }),
      ),
  },
  {
    name: "confirm",
    description: "yes/no choice with default and answer transformer",
    value: async () =>
      report(
        await Inquirer.confirm({
          message: "Do you like Inquirer?",
          default: false,
          transformer: (yes) => (yes ? "Yes!" : "Nope"),
        }),
      ),
  },
  {
    name: "select",
    description: "single choice from a list with descriptions, separators and disabled items",
    value: async () =>
      report(
        await Inquirer.select({
          message: "Pick a language",
          choices: [
            { value: "ts", name: "TypeScript", description: "recommended" },
            { value: "js", name: "JavaScript" },
            new Inquirer.Separator(),
            { value: "coffee", name: "CoffeeScript", disabled: "(deprecated)" },
          ],
          default: "ts",
        }),
      ),
  },
  {
    name: "checkbox",
    description: "multiple choices from a list, with 'a' (all) and 'i' (invert) shortcuts",
    value: async () =>
      report(
        await Inquirer.checkbox({
          message: "Pick fruits",
          choices: [
            { value: "apple", checked: true },
            { value: "banana" },
            { value: "cherry" },
            new Inquirer.Separator(),
            { value: "durian", disabled: "(out of season)" },
          ],
          required: true,
          validate: (choices) => choices.length <= 2 || "At most 2 fruits",
        }),
      ),
  },
  {
    name: "search",
    description: "searchable single choice backed by an async source",
    value: async () =>
      report(
        await Inquirer.search({
          message: "Search for a fruit",
          source: async (term, { signal }) => {
            // Simulate a slow lookup; the signal fires when the term changes before it completes.
            await abortSignalContext.setTimeoutPromise(300, undefined, { signal });
            return fruits.filter((fruit) => fruit.includes(term ?? ""));
          },
          pageSize: 5,
        }),
      ),
  },
  {
    name: "expand",
    description: "single choice by pressing a key, 'h' expands the list",
    value: async () =>
      report(
        await Inquirer.expand({
          message: "Conflict on `file.ts`:",
          default: "y",
          choices: [
            { key: "y", name: "Overwrite", value: "overwrite" },
            { key: "a", name: "Overwrite this one and all next", value: "overwrite_all" },
            { key: "d", name: "Show diff", value: "diff" },
            { key: "x", name: "Abort", value: "abort" },
          ],
        }),
      ),
  },
  {
    name: "rawlist",
    description: "single choice from a numbered list, typed by number or key",
    value: async () =>
      report(
        await Inquirer.rawlist({
          message: "Pick a package manager",
          choices: [
            { name: "npm", value: "npm" },
            { name: "yarn", value: "yarn" },
            new Inquirer.Separator(),
            { key: "p", name: "pnpm", value: "pnpm" },
          ],
        }),
      ),
  },
  {
    name: "editor",
    description: "multi-line input in $VISUAL / $EDITOR, opened on Enter",
    value: async () =>
      report(
        await Inquirer.editor({
          message: "Write a short bio of at least 2 lines",
          default: "# Bio\n\n",
          postfix: ".md",
          validate: (text) => text.trim().split("\n").length >= 2 || "At least 2 lines",
        }),
      ),
  },
  {
    name: "sequence",
    description: "several prompts, later ones using earlier answers",
    value: async () => {
      const name = await Inquirer.input({ message: "What is your name?", default: "stranger" });
      const color = await Inquirer.select({
        message: `What is your favorite color, ${name}?`,
        choices: ["red", "green", "blue"],
      });
      report({ name, color });
    },
  },
  {
    name: "theme",
    description: "prompt with customized prefix, cursor, colors and numbered choices",
    value: async () =>
      report(
        await Inquirer.select({
          message: "Pick a color",
          choices: ["red", "green", "blue"],
          theme: {
            prefix: { idle: magenta("?"), done: magenta("✔") },
            icon: { cursor: "→" },
            style: { highlight: magenta, answer: green },
            indexMode: "number",
          },
        }),
      ),
  },
  {
    name: "clearPromptOnDone",
    description: "prompt erased from the screen once answered",
    value: async () =>
      report(
        await Inquirer.confirm(
          { message: "This prompt disappears once answered. Continue?" },
          { clearPromptOnDone: true },
        ),
      ),
  },
  {
    name: "timeout",
    description: "prompt aborted by a signal, falling back to a default value",
    value: async () =>
      report(
        await Inquirer.input(
          { message: "Enter a value (defaults in 5 seconds)" },
          { signal: AbortSignal.timeout(5000) },
        ).catch((err: unknown) => {
          if (isPromptError(err, "AbortPromptError")) return "default value";
          throw err;
        }),
      ),
  },
];

/** Log the prompt result. */
function report(value: unknown) {
  console.log(green(`Result: ${JSON.stringify(value)}`));
}

/**
 * Whether the error is the one Inquirer rejects a prompt with on Ctrl+C or on an aborted signal.
 *
 * The error classes live in `@inquirer/core`, which `@inquirer/prompts` does not re-export, so the
 * error is matched by name.
 */
function isPromptError(err: unknown, name: "ExitPromptError" | "AbortPromptError") {
  return err instanceof Error && err.name === name;
}

/**
 * Repeatedly let the user pick a prompt and demonstrate it, until the pick is cancelled.
 */
async function main() {
  console.log(bright("Inquirer prompts demo"));
  for (;;) {
    let demo: Demo;
    try {
      demo = await Inquirer.select({
        message: "Pick a prompt to demonstrate (Ctrl+C to quit)",
        choices: demos,
        pageSize: demos.length,
      });
    } catch (err) {
      if (!isPromptError(err, "ExitPromptError")) throw err;
      console.log("Bye!");
      return;
    }
    try {
      await demo();
    } catch (err) {
      if (!isPromptError(err, "ExitPromptError")) throw err;
      console.log(yellow("Cancelled"));
    }
  }
}

await main();
