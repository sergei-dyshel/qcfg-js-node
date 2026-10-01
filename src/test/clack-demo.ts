import { abortSignalContext } from "../lib";
import { Clack } from "../lib/terminal";

type Demo = () => Promise<void> | void;

const fruits = ["apple", "banana", "cherry", "grape", "lemon", "mango", "orange", "peach"].map(
  (value) => ({ value }),
);

const demos: Clack.Option<Demo>[] = [
  {
    label: "text",
    hint: "single-line input with placeholder and validation",
    value: async () =>
      report(
        await Clack.text({
          message: "What is your name?",
          placeholder: "John Doe",
          validate: (value) => ((value ?? "").length < 2 ? "At least 2 characters" : undefined),
        }),
      ),
  },
  {
    label: "multiline",
    hint: "multi-line input",
    value: async () =>
      report(
        await Clack.multiline({
          message: "Tell something about yourself",
          placeholder: "Press Enter twice to submit",
        }),
      ),
  },
  {
    label: "password",
    hint: "masked input",
    value: async () =>
      report(
        await Clack.password({
          message: "Enter a password",
          validate: (value) => ((value ?? "").length < 4 ? "At least 4 characters" : undefined),
        }),
      ),
  },
  {
    label: "confirm",
    hint: "yes/no choice",
    value: async () => report(await Clack.confirm({ message: "Do you like Clack?" })),
  },
  {
    label: "select",
    hint: "single choice from a list",
    value: async () =>
      report(
        await Clack.select({
          message: "Pick a language",
          options: [
            { value: "ts", label: "TypeScript", hint: "recommended" },
            { value: "js", label: "JavaScript" },
            { value: "coffee", label: "CoffeeScript", hint: "disabled", disabled: true },
          ],
        }),
      ),
  },
  {
    label: "selectKey",
    hint: "single choice by pressing a key",
    value: async () =>
      report(
        await Clack.selectKey({
          message: "Continue?",
          options: [
            { value: "y", label: "yes" },
            { value: "n", label: "no" },
            { value: "m", label: "maybe" },
          ],
        }),
      ),
  },
  {
    label: "multiselect",
    hint: "multiple choices from a list",
    value: async () =>
      report(
        await Clack.multiselect({
          message: "Pick fruits",
          options: fruits,
          initialValues: ["apple"],
          required: false,
        }),
      ),
  },
  {
    label: "groupMultiselect",
    hint: "multiple choices from grouped lists",
    value: async () =>
      report(
        await Clack.groupMultiselect({
          message: "Define your project",
          options: {
            Testing: [{ value: "jest" }, { value: "playwright", hint: "end-to-end" }],
            Language: [
              { value: "ts", label: "TypeScript" },
              { value: "js", label: "JavaScript" },
            ],
          },
        }),
      ),
  },
  {
    label: "autocomplete",
    hint: "searchable single choice",
    value: async () =>
      report(
        await Clack.autocomplete({
          message: "Search for a fruit",
          options: fruits,
          placeholder: "Type to search...",
          maxItems: 5,
        }),
      ),
  },
  {
    label: "autocompleteMultiselect",
    hint: "searchable multiple choices",
    value: async () =>
      report(
        await Clack.autocompleteMultiselect({
          message: "Search for fruits",
          options: fruits,
          placeholder: "Type to search...",
          maxItems: 5,
        }),
      ),
  },
  {
    label: "path",
    hint: "file/directory path with suggestions",
    value: async () => report(await Clack.path({ message: "Select a file", root: process.cwd() })),
  },
  {
    label: "date",
    hint: "date picker",
    value: async () =>
      report(await Clack.date({ message: "Pick a date", initialValue: new Date() })),
  },
  {
    label: "group",
    hint: "sequence of prompts with access to previous answers",
    value: async () =>
      report(
        await Clack.group(
          {
            name: () => Clack.text({ message: "What is your name?" }),
            color: ({ results }) =>
              Clack.text({
                message: `What is your favorite color, ${results.name ?? "stranger"}?`,
              }),
          },
          { onCancel: () => Clack.log.warn("Group cancelled") },
        ),
      ),
  },
  {
    label: "note",
    hint: "titled block of text",
    value: () => Clack.note("Notes can span\nmultiple lines.", "Note title"),
  },
  {
    label: "box",
    hint: "text framed in a box",
    value: () =>
      Clack.box("Centered content", "Box title", { contentAlign: "center", titleAlign: "center" }),
  },
  {
    label: "log",
    hint: "messages of various levels",
    value: () => {
      Clack.log.message("Plain message");
      Clack.log.info("Info message");
      Clack.log.step("Step message");
      Clack.log.success("Success message");
      Clack.log.warn("Warning message");
      Clack.log.error("Error message");
    },
  },
  {
    label: "stream",
    hint: "message streamed from an async iterable",
    value: () =>
      Clack.stream.step(
        (async function* () {
          for (const word of "This message arrives word by word".split(" ")) {
            await abortSignalContext.setTimeoutPromise(200);
            yield word + " ";
          }
        })(),
      ),
  },
  {
    label: "spinner",
    hint: "spinner with changing message",
    value: async () => {
      const spinner = Clack.spinner();
      spinner.start("Loading");
      await abortSignalContext.setTimeoutPromise(1000);
      spinner.message("Still loading");
      await abortSignalContext.setTimeoutPromise(1000);
      spinner.stop("Loaded");
    },
  },
  {
    label: "progress",
    hint: "progress bar",
    value: async () => {
      const max = 10;
      const progress = Clack.progress({ max });
      progress.start("Downloading");
      for (let i = 1; i <= max; i++) {
        await abortSignalContext.setTimeoutPromise(200);
        progress.advance(1, `Downloading chunk ${i}/${max}`);
      }
      progress.stop("Downloaded");
    },
  },
  {
    label: "tasks",
    hint: "sequence of tasks, each with a spinner",
    value: () =>
      Clack.tasks([
        {
          title: "Installing",
          task: async (message) => {
            await abortSignalContext.setTimeoutPromise(1000);
            message("Almost done");
            await abortSignalContext.setTimeoutPromise(1000);
            return "Installed";
          },
        },
        {
          title: "Building",
          task: async () => {
            await abortSignalContext.setTimeoutPromise(1000);
            return "Built";
          },
        },
      ]),
  },
  {
    label: "taskLog",
    hint: "log of a running task, cleared on success",
    value: async () => {
      const log = Clack.taskLog({ title: "Compiling" });
      for (let i = 1; i <= 5; i++) {
        log.message(`Compiling module ${i}`);
        await abortSignalContext.setTimeoutPromise(500);
      }
      log.success("Compiled");
    },
  },
];

/**
 * Log the prompt result, or a notice if the user cancelled the prompt.
 */
function report(value: unknown) {
  if (Clack.isCancel(value)) Clack.log.warn("Cancelled");
  else Clack.log.success(`Result: ${JSON.stringify(value)}`);
}

/**
 * Repeatedly let the user pick a primitive and demonstrate it, until the pick is cancelled.
 */
async function main() {
  Clack.intro("Clack prompts demo");
  for (;;) {
    const demo = await Clack.select({
      message: "Pick a primitive to demonstrate (Esc or Ctrl+C to quit)",
      options: demos,
      maxItems: 10,
    });
    if (Clack.isCancel(demo)) {
      Clack.outro("Bye!");
      return;
    }
    await demo();
  }
}

await main();
