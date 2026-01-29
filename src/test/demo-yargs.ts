import { Yargs } from "../lib/yargs-ns";

// wrap options with `Yargs.options` for type-checking
const commonOptions = Yargs.options({
  "common-option": { type: "boolean", desc: "Some common option" },
  // kebab-case alias for snake-case option name
  another_common_option: {
    type: "string",
    desc: "Another commont options",
    alias: "another-common-option",
  },
});

function addCommonOptions<T>(argv: Yargs.Argv<T>) {
  return argv.options(commonOptions);
}

function processCommonOptions(opts: Yargs.InferredOptionTypes<typeof commonOptions>) {
  console.log(opts["common-option"], opts.another_common_option);
}

function addCommonPositional<T>(argv: Yargs.Argv<T>) {
  return argv.positional("subcmd", {
    string: true,
    demandOption: true, // required
    desc: "Subcommand, implemented as positional argument",
    choices: ["cmd1", "cmd2"] as const,
  });
}

const yargs = Yargs.addVerbose(Yargs.create({ noFail: true }))
  .options(
    Yargs.options({
      json: { type: "boolean", desc: "Output as json", alias: "j" },
    }),
  )
  .command(["help", "h"], "Show detailed help", Yargs.emptyBuilder, () => {
    process.stdout.write("Some help\n");
  })
  .command(
    "first <subcmd> [<arg>]",
    "First command",
    (yargs) =>
      addCommonOptions(
        addCommonPositional(
          yargs.positional("arg", { type: "string", default: "def" }).options({
            opt: { type: "string", desc: "String option" },
            choice: { type: "string", choices: ["one", "two", "three"] as const },
          }),
        ),
      ),
    (args) => {
      console.log("first options", args);
    },
  )
  .command(
    "second [<varargs>...]",
    "Second command",
    (yargs) =>
      addCommonOptions(
        yargs
          .positional("varargs", {
            type: "string",
            array: true,
            desc: "Variable arguments",
            coerce: (args: string[]) => new Set<string>(args),
          })
          .options(
            Yargs.options({
              ...commonOptions,
              output: {
                type: "string",
                alias: ["o", "out"],
                desc: "Output file. If '-' - write to stdout. If not given, open with default gui viewer, otherwise write to stdout.",
              },
              jobs: {
                alias: "j",
                type: "number",
                desc: "Number of jobs",
                default: 1,
              },
              debug: {
                boolean: true,
                conflicts: "jobs",
              },
            }),
          )
          .epilog("Command speicifc epilog"),
      ),
    (args) => {
      processCommonOptions(args);
      console.log(args.jobs + 1, args.output);
      console.log(args.varargs?.entries());
    },
  )
  .epilog("Some general epilog help");

yargs.middleware((opts) => {
  // some initialization done before running any command handler
  yargs.fail((msg, err, _yargs) => {
    // override default exception handler
    Yargs.defaultFail(msg, err, { verbose: opts.verbose > 1 });
  });
});

void yargs.parseAsync();
