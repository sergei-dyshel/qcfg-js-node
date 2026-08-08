# oclif Knowledge Base

oclif is a framework for building command-line interfaces (CLIs) using Node.js. You can use it like a simple flag parser, but it's capable of much more. It's designed to be extensible so that you can easily add plugins or build your own for users to install at runtime. Everything is customizable in oclif — even the flag parser and help generation is optional and can be replaced. It provides smart defaults without locking you in to any specific tools or behavior.

This document is a single-file knowledge base for **writing CLIs with oclif**. It covers basic usage, advanced examples, pitfalls, tips, and recipes.

## Table of Contents

- [Getting Started](#getting-started)
- [Project Anatomy](#project-anatomy)
- [Generator Commands](#generator-commands)
- [Commands](#commands)
- [Command Arguments](#command-arguments)
- [Command Flags](#command-flags)
- [Command Flag Constraints](#command-flag-constraints)
- [Topics](#topics)
- [Aliases](#aliases)
- [Configuring Your CLI](#configuring-your-cli)
- [Command Discovery Strategies](#command-discovery-strategies)
- [The Config Object](#the-config-object)
- [Custom Base Class](#custom-base-class)
- [Flag Inheritance](#flag-inheritance)
- [Hooks](#hooks)
- [JSON Output](#json-output)
- [Error Handling](#error-handling)
- [Custom Help Classes](#custom-help-classes)
- [Themes](#themes)
- [User Experience](#user-experience)
- [Logging](#logging)
- [Debugging](#debugging)
- [Performance](#performance)
- [Plugins](#plugins)
- [Just-in-Time Plugin Installation](#just-in-time-plugin-installation)
- [Plugin Loading](#plugin-loading)
- [Flexible Taxonomy](#flexible-taxonomy)
- [ESM](#esm)
- [Running Commands Programmatically](#running-commands-programmatically)
- [Testing](#testing)
- [Pitfalls](#pitfalls)
- [Tips](#tips)
- [Cookbook](#cookbook)

---

## Getting Started

### Create an oclif Project from Scratch

To create a new oclif project from scratch, run the `oclif generate` command.

```
$ oclif generate mynewcli
Generating mynewcli in /Users/me/oclif/mynewcli
? Select a module type ESM
? NPM package name mynewcli
? Command bin name the CLI will export mynewcli
<more prompts...>

$ cd mynewcli
$ ./bin/dev.js hello world
hello world! (./src/commands/hello/world.ts)
```

The command creates a new project based on templates (see [Project Anatomy](#project-anatomy)).

After `oclif generate` completes, run your CLI using the included bin scripts.

- Use `bin/dev.js` to run your CLI in development mode:

  ```
  $ ./bin/dev.js hello world
  hello world! (./src/commands/hello/world.ts)
  ```

- Use `bin/run.js` to run your CLI in production mode:

  ```
  $ ./bin/run.js hello world
  hello world! (./src/commands/hello/world.ts)
  ```

### Initialize oclif in an Existing Project

If you want to start using oclif inside an existing project, then use the `oclif init` command to add the necessary files, dependencies, and configuration.

```
$ oclif init
? Command bin name the CLI will export (my-pkg): my-pkg
? Select topic separator: spaces
? Select a module type: CommonJS
? Select a package manager: npm

Created CLI in my-pkg
```

`oclif init` adds the following:

- bin scripts: `bin/run.js`, `bin/run.cmd`, `bin/dev.js`, and `bin/dev.cmd`.
- `oclif` section to `package.json` with the `bin`, `dirname`, `commands`, and `topicSeparator` properties set. See [Configuring Your CLI](#configuring-your-cli).
- `@oclif/core` to the `dependencies` property in your `package.json` (if it's not already there).
- `ts-node` to the `devDependencies` property in your `package.json` (if it's not already there).

### Add Commands

After you've generated an oclif project or initialized it in your existing project, start adding new [commands](#commands). This example creates a new command with the TypeScript source file `src/commands/foo/bar.ts` that you can customize to do whatever you want:

```
$ oclif generate command foo:bar
```

### Add Hooks

You can also add [hooks](#hooks) to your CLI that allow you to further customize the behavior of your CLI:

```
$ oclif generate hook my-hook --event init
```

---

## Project Anatomy

When you run `oclif generate`, you're prompted whether you want to use either CommonJS or ESM for your CLI. Both options produce the same CLI, with the same `tsconfig` file, `bin` scripts, sample commands, and so on.

### Bin Scripts

The generated CLI project contains 4 `bin` scripts that you can use for either production or development.

- `bin/run.js` - Run the CLI in production (macOS and Linux)
- `bin/dev.js` - Run the CLI in development (macOS and Linux)
- `bin/run.cmd` - Run the CLI in production (Windows)
- `bin/dev.cmd` - Run the CLI in development (Windows)

The `bin` entry in your `package.json` points to the `bin/run.js` file, which in turn tells `npm` to use that file when installing the CLI.

We encourage you to use the `dev` scripts for your local development. Doing so causes oclif to auto-transpile your TypeScript at runtime so you don't have to worry about compiling your code before every command execution. The `dev` scripts also produce more verbose warnings and errors, which makes it easier to figure out what went wrong.

The `dev.js` script uses `ts-node` as the Node.js runtime. However, you can use any of the following if you prefer:

- TypeScript Execute (tsx)
- Bun
- `node` - If you use `node` and ESM, make sure you're using a loader that allows it to use ESM modules, such as `--loader ts-node/esm`. See [ESM](#esm) for more information.

For all of these Node.js runtimes, you can point the hashbang (`#!`) in the `dev.js` and `run.js` files to a global installation of the runtime (such as `ts-node`) or to a locally installed one (`node_modules/.bin/ts-node`).

### Configuration Files

The generated CLI also comes with several configuration files that you can easily modify, or even remove, to suit your needs.

- `.eslintrc.json` - Recommended plugins and settings for `eslint`.
- `.eslintignore` - Recommended `.eslintignore` to go with the recommended `eslint` configuration.
- `.mocharc.json` - Recommended settings for `mocha`.
- `.prettierrc.json` - Recommended `prettier` settings.
- `tsconfig.json` - Recommended compiler options for TypeScript projects.
- `package.json` - Recommended scripts, dependencies, and `oclif` settings.

### Example Commands and Tests

The generated CLI project comes with two sample commands that you can use as a base to build your own.

- `hello` - `src/commands/hello/index.ts`
- `hello world` - `src/commands/hello/world.ts`

Test files for each of the sample commands are generated under the `tests` folder. These tests use `@oclif/test` and `mocha`. However, feel free to set up your tests with any testing utilities that better suit your needs.

---

## Generator Commands

Use these commands to generate the scaffolding for a new CLI, a command, or a hook. Run each command with the `--help` flag, but without its argument, to see the same information documented below; for example, `oclif generate --help`.

### `oclif generate NAME`

Generate a new CLI.

```
USAGE
  $ oclif generate NAME [--author <value>] [--bin <value>] [--description <value>] [--license <value>]
    [--module-type CommonJS|ESM] [--name <value>] [--owner <value>] [--package-manager npm|yarn|pnpm] [--repository
    <value>] [-d <value>] [-y]

ARGUMENTS
  NAME  Directory name of new project.

FLAGS
  -d, --output-dir=<value>        Directory to build the CLI in.
  -y, --yes                       Use defaults for all prompts. Individual flags will override defaults.
      --author=<value>            Supply answer for prompt: Author
      --bin=<value>               Supply answer for prompt: Command bin name the CLI will export
      --description=<value>       Supply answer for prompt: Description
      --license=<value>           Supply answer for prompt: License
      --module-type=<option>      Supply answer for prompt: Select a module type
                                  <options: CommonJS|ESM>
      --name=<value>              Supply answer for prompt: NPM package name
      --owner=<value>             Supply answer for prompt: Who is the GitHub owner of repository
                                  (https://github.com/OWNER/repo)
      --package-manager=<option>  Supply answer for prompt: Select a package manager
                                  <options: npm|yarn|pnpm>
      --repository=<value>        Supply answer for prompt: What is the GitHub name of repository
                                  (https://github.com/owner/REPO)

DESCRIPTION
  Generate a new CLI

  This will generate a fully functional oclif CLI that you can build on. It will prompt you for all the necessary
  information to get started. If you want to skip the prompts, you can pass the --yes flag to accept the defaults for
  all prompts. You can also pass individual flags to set specific values for prompts.

  Head to oclif.io/docs/introduction to learn more about building CLIs with oclif.

EXAMPLES
  Generate a new CLI with prompts for all properties

    $ oclif generate my-cli

  Automatically accept default values for all prompts

    $ oclif generate my-cli --yes

  Supply answers for specific prompts

    $ oclif generate my-cli --module-type CommonJS --author "John Doe"

  Supply answers for specific prompts and accept default values for the rest

    $ oclif generate my-cli --module-type CommonJS --author "John Doe" --yes
```

### `oclif generate command NAME`

Add a command to an existing CLI or plugin.

```
USAGE
  $ oclif generate command NAME [--commands-dir <value>] [--force]

ARGUMENTS
  NAME  name of command

FLAGS
  --commands-dir=<value>  [default: src/commands] The directory to create the command in.
  --force                 Overwrite existing files.

DESCRIPTION
  Add a command to an existing CLI or plugin.
```

### `oclif generate hook NAME`

Add a hook to an existing CLI or plugin.

```
USAGE
  $ oclif generate hook NAME [--event <value>] [--force]

ARGUMENTS
  NAME  Name of hook (snake_case).

FLAGS
  --event=<value>  [default: init] Event to run hook on.
  --force          Overwrite existing files.

DESCRIPTION
  Add a hook to an existing CLI or plugin.
```

---

## Commands

A basic command looks like the following in TypeScript:

```js
import {Command} from '@oclif/core'

export class MyCommand extends Command {
  static description = 'description of this example command'

  async run(): Promise<void> {
    console.log('running my command')
  }
}
```

The only part that is required is the run function. Accept user input with [arguments](#command-arguments) and [flags](#command-flags).

In JavaScript:

```js
const { Command } = require("@oclif/core");

class MyCommand extends Command {
  async run() {
    console.log("running my command");
  }
}

MyCommand.description = "description of this example command";

module.exports = MyCommand;
```

Note that the following examples will be in TypeScript. As JavaScript does not yet have static class properties, you will have to add them to the class after it is declared like we did with the description above.

### Avoiding Timeouts

In order to avoid command executions running indefinitely, oclif will terminate the node process 10 seconds after `Command.run` resolves. This means that all command logic inside the `run` method should either run synchronously or should return a `Promise`. This will allow the entire command to run before the 10 second timeout starts.

In other words, **if you execute a promise in `Command.run` without awaiting it, then the command will likely timeout before it's completed.**

### Other Command Options

```typescript
import { Command, Flags } from "@oclif/core";

export class MyCommand extends Command {
  static summary = "A brief overview of your command.";
  static description = `
An in-depth description of the command.
It can be multiline.
`;

  // hide the command from help
  static hidden = false;

  // custom usage string for help
  // this overrides the default usage
  static usage = "mycommand --myflag";

  // examples to add to help
  // <%= config.bin %> resolves to the executable name
  // <%= command.id %> resolves to the command name
  static examples = [
    // Examples can be simple strings
    "<%= config.bin %> <%= command.id %> --help",
    // Or objects that provide a description of the example command
    {
      description: "Force the command to execute",
      command: "<%= config.bin %> <%= command.id %> --force",
    },
  ];

  // this makes the parser not fail when it receives invalid arguments
  // defaults to true
  // set it to false if you need to accept a variable number of arguments
  static strict = false;

  // define aliases that can execute this command.
  static aliases = ["alternate:name:for:this:command"];

  // Set to true if you want to add the --json flag to your command.
  // oclif will automatically suppress logs (if you use this.log, this.warn, or this.error) and
  // display the JSON returned by the command's run method.
  static enableJsonFlag = true;

  async run() {
    // show a warning
    this.warn("uh oh!");
    // exit with an error message
    this.error("uh oh!!!");
    // exit with status code
    this.exit(1);
  }
}
```

### Command Methods

The following assumes you are in the `run()` method of an oclif command.

#### `this.log(message: string)`

Output message to stdout (non-blocking). `console.log()` works fine too, but that is a blocking call and won't be automatically suppressed when the `--json` flag is present. This uses `util.format()` which behaves the same as `console.log()`.

```typescript
this.log("hello, world!");
```

#### `this.warn(message: string | Error)`

Display an error or message as a warning

```typescript
this.warn("uh oh!");
this.warn(new Error("uh oh!"));
```

#### `this.error(message: string | Error, options?: {code?: string, exit?: number, ref?: string; suggestions?: string[];})`

Display error and exit. Also add a code to error object or exit status.

```typescript
this.error("uh oh!", { exit: 2 });
this.error(new Error("uh oh!"));
```

The options object has the following options:

- `exit` — exit code to use
- `code` — a unique error code for the type of error
- `suggestions` — an array of suggestions for a user to try next that may be useful or provide additional context
- `ref` — a url to documentation related to this error or fixing it

The `message`, `code`, `suggestions`, `ref` properties will be displayed when an error is shown. Reusable `Error` classes can be created that display the optional outputs above by implementing the `PrettyPrintableError` interface from the `Errors` namespace from `@oclif/core` and `this.error` will handle them appropriately.

These errors are friendly and won't show a traceback unless debugging is enabled with `DEBUG=*`.

```typescript
import { CLIError } from "@oclif/errors";

throw new CLIError("my friendly error");
```

Any error caught by the command of this `CLIError` type will be shown without traceback.

#### `this.exit(code: number = 0)`

Exit process. Defaults to status 0.

```typescript
this.exit();
this.exit(1);
```

#### `this.logToStderr(message: string)`

Log a message to the terminal's `stderr`.

#### `this.jsonEnabled()`

Returns `true` if the `--json` flag is present and `enableJsonFlag` is set to `true`

#### `this.toSuccessJson(result: unknown)`

Modify the command's success JSON output before it's displayed to the user.

#### `this.toErrorJson(result: unknown)`

Modify the command's error JSON output before it's displayed to the user.

---

## Command Arguments

Arguments are positional arguments passed to the command. For example, if this command was run with `mycli arg1 arg2` it would be declared like this:

```typescript
import { Args, Command } from "@oclif/core";

export class MyCLI extends Command {
  static args = {
    firstArg: Args.string(),
    secondArg: Args.string(),
  };

  async run() {
    // can get args as an object
    const { args } = await this.parse(MyCLI);
    this.log(`running my command with args: ${args.firstArg}, ${args.secondArg}`);
    // can also get the args as an array
    const { argv } = await this.parse(MyCLI);
    this.log(`running my command with args: ${argv[0]}, ${argv[1]}`);
  }
}
```

Here are the options arguments can have:

```js
static args = {
  firstArg: Args.string(
    {
      name: 'file',                     // name of arg to show in help and reference with args[name]
      required: false,                  // make the arg required with `required: true`
      description: 'output file',       // help description
      hidden: true,                     // hide this arg from help
      parse: async input => 'output',   // instead of the user input, return a different value
      default: 'world',                 // default value if no arg input. Can also be an async function.
      defaultHelp: 'a dynamic value'    // dynamic default value to show in help output (e.g. current working directory). Can be an async function that returns a string or undefined
      options: ['a', 'b'],              // only allow input to be from a discrete set
      ignoreStdin: false,               // set to true to ignore any value provided by stdin
      noCacheDefault: false,            // if true, the value returned by defaultHelp will not be cached in the oclif.manifest.json.
      multiple: false                   // if true, this argument will support multiple inputs and parse them as an array
    }
  ),
}
```

Here are the types of args that `Args` exports:

- `string`
- `integer`
- `boolean`
- `url`
- `file`
- `directory`
- `custom`

For variable-length arguments, use the `multiple: true` property. When you use it, you must also set all args before and after the variable-length argument to `required: true`.

```typescript
import { Args, Command } from "@oclif/core";

export class MyCLI extends Command {
  static args = {
    arg1: Args.string({ required: true }),
    arg2: Args.string({ multiple: true, required: true }),
    arg3: Args.string({ required: true }),
  };

  async run() {
    const { args } = await this.parse(MyCLI);
    this.log(`arg 1 is ${args.arg1}`); // args.arg1 is a string
    this.log(`arg 2 is ${args.arg2.join(",")}`); // args.arg2 is a string[]
    this.log(`arg3 is ${args.arg3}`); // args.arg3 is a string
  }
}
```

Arguments can also be piped via stdin. This is particularly useful when creating scripts with your CLI commands. For example:

```
$ echo arg1 | mycli
running my command with args: arg1
```

This behavior can be disabled on an argument by setting the `ignoreStdin` property to `true` on the argument's definition.

---

## Command Flags

Flag options are non-positional arguments passed to the command. Flags can either be option flags which take an argument, or boolean flags which do not. An option flag must have an argument.

For example, if this command was run like this:

```
$ mycli --force --file=./myfile
```

It would be declared like this:

```typescript
import { Command, Flags } from "@oclif/core";

export class MyCLI extends Command {
  static flags = {
    // can pass either --force or -f
    force: Flags.boolean({ char: "f" }),
    file: Flags.string(),
  };

  async run() {
    const { flags } = await this.parse(MyCLI);
    if (flags.force) console.log("--force is set");
    if (flags.file) console.log(`--file is: ${flags.file}`);
  }
}
```

Here are the options flags can have:

```js
static flags = {
  name: Flags.string({
    // The following can be set on both boolean and option flag (e.g. string, integer, url, custom, etc) types.
    char: 'n',                                   // shorter flag version
    summary: 'brief summary',                    // help summary for flag
    helpLabel: '--my-flags',                     // The flag label to show in help. Defaults to "[-<char>] --<name>" where -<char> is only displayed if the char is defined.
    helpGroup: 'THE BEST FLAGS',                 // Put flag into THE BEST FLAGS group in help
    description: 'in-depth overview',            // help description for flag
    hidden: false,                               // hide from help
    multiple: false,                             // allow setting this flag multiple times
    env: 'MY_NAME',                              // default to value of environment variable
    options: ['a', 'b'],                         // only allow the value to be from a discrete set
    parse: async input => 'output',              // instead of the user input, return a different value
    default: 'world',                            // default value if flag not passed (can be an async function that returns a string or undefined)
    defaultHelp: 'a dynamic value'               // dynamic default value to show in help output (e.g. current working directory). Can be an async function that returns a string or undefined
    required: false,                             // make flag required
    aliases: ['username', 'u'],                  // aliases for the flag - can be short char or long flags
    charAliases: ['u', 'n'],                     // single character aliases for the flag
    deprecated: false,                           // mark the flag as deprecated.
    deprecateAliases: false,                     // emit deprecation warning anytime a flag alias is provided
    noCacheDefault: false,                       // if true, the value returned by defaultHelp will not be cached in the oclif.manifest.json.
    dependsOn: ['extra-flag'],                   // this flag requires another flag
    exclusive: ['extra-flag'],                   // this flag cannot be specified alongside this other flag
    exactlyOne: ['extra-flag', 'another-flag'],  // exactly one of these flags must be provided
    compatible: ['extra-flag'],                  // this flag can ONLY be used in combination with the provided flags
    relationships: [                             // define complex relationships between flags
      // Make this flag dependent on all of these flags
      {type: 'all', flags: ['flag-one', 'flag-two']}
      // Make this flag dependent on at least one of these flags
      {type: 'some', flags: ['flag-three', 'flag-four']}
      // Make this flag exclusive of all these flags
      {type: 'none', flags: ['flag-five', 'flag-six']}
      // Make this only compatible with these flags
      {type: 'only', flags: ['flag-one', 'flag-two']}

      // Make this flag dependent on all of these flags
      {type: 'all', flags: [
        'flag-one',
        'flag-two',
        // Include flag-seven but only when flag-eight is equal to FooBar
        {name: 'flag-seven', when: async (flags) => flags['flag-eight'] === 'FooBar'}
      ]}
    ],
    // The following properties cannot be set on boolean flags
    helpValue: '<name>',                         // The flag value to show in help. Defaults to "<value>",
    multipleNonGreedy: false,                    // Parse one value per flag to allow `-m val1 -m val2` but disallow `-m val1 val2`. Only respected if multiple is set to true
    delimiter: ','                               // Delimiter to separate the values for a multiple value flag. Only respected if multiple is set to true. Default behavior is to separate on spaces.
    allowStdin: false,                           // Allow input value to be read from stdin if the provided value is `-`. Can also be set to `only` to allow flag to always read from stdin even if no value is provided.
  }),

  // flag with no value (-f, --force)
  force: Flags.boolean({
    // Boolean flags take all the same properties described in the previous example
    // in addition to:
    allowNo: true // Support reversible boolean flag with `--no-` prefix (e.g. `--no-force`). This is disabled by default.
  }),
}
```

### Custom Flags

For larger CLIs, it can be useful to declare a custom flag that can be shared amongst multiple commands. Here is an example of a custom flag:

```typescript
// src/flags.ts
import { Flags } from "@oclif/core";

class Team {
  public name: string;
  // etc...
}

function getTeam(): Promise<Team> {
  // imagine this reads a configuration file or something to find the team
  return new Team();
}

export const team = Flags.custom<Team>({
  char: "t",
  description: "team to use",
  default: async () => getTeam(),
});

// src/commands/mycommand.ts
import { team } from "../flags";
import { Command } from "@oclif/core";

export class MyCLI extends Command {
  static flags = {
    team: team({
      required: true,
    }),
  };

  async run() {
    const { flags } = await this.parse(MyCLI);
    if (flags.team) console.log(`--team is ${flags.team.name}`);
  }
}
```

Real-world examples of custom flags (from the Salesforce CLI):

- A `salesforceId` flag that ensures the provided string is a valid Salesforce Id.
- A `duration` flag that converts a provided integer into a `Duration` instance for working with time based values.

### Alternative Flag Inputs

Here are some other ways the user can use input flags. This is assuming the command has flags like `-f, --file=file` and `-v, --verbose` (string and boolean flag):

```sh-session
$ mycli --verbose
$ mycli -v
$ mycli --file=foo
$ mycli --file foo
$ mycli -f foo
$ mycli -f=foo
$ mycli -ffoo
$ mycli -vffoo
```

The last one seems a little odd at first glance, but it's relatively standard in unix and makes commands like `tar -xvzfmytarball.tar.gz` possible.

---

## Command Flag Constraints

As an alternative to declaring flag constraints at the flag-level using properties like `exclusive`, `exactlyOne`, etc, flag constraints may also be declared at the command level, using a syntax that should be very familiar to users of `chai` or `jest`.

As an example, here is how one could declare a command with the boolean flags `foo`, `bar`, and `baz`, and declare that exactly two of these flags must be used. E.g., `MyCLI --foo --baz` is acceptable but `MyCLI --foo` or `MyCLI --foo --bar --baz` would throw an error.

```typescript
import { Command, Flags, Constraints } from "@oclif/core";

export class MyCLI extends Command {
  static flags = {
    foo: Flags.boolean(),
    bar: Flags.boolean(),
    baz: Flags.boolean(),
  };

  static constraints = [Constraints.flags("foo", "bar", "baz").are.requiredExactlyN(2)];

  async run() {
    const { flags } = await this.parse(MyCLI);
    // ...
  }
}
```

### Constraint API Reference

#### Top-level functions

**`flag(name)`/`flags(name1, name2, ...)`**

`flag()` and `flags()` are methods that act as "openers" for the constraint statements. The first accepts only one flag, while the second accepts multiple flags.

**`combinationOf(name1, name2, ...)`**

Can be used in the arguments of `.dependentOn()` or `.exclusiveWith()` to denote a set of flags that are evaluated as a whole instead of individually.

#### Chainable properties

**`.is`/`.are`**

Optional chaining properties that allow you to write your constraints in something that reads more naturally.

The two constraints are equivalent, but you might find one of them easier to read.

```typescript
Constraint.flags("foo", "bar").requiredAny();
```

```typescript
Constraints.flags("foo", "bar").are.requiredAny();
```

#### Constraining functions

Functions that act as constrainers on the flags specified in `flag()` or `flags()`.

**`.dependentOn(name1, name2, ...)`**

Indicate that the constrained flags require the presence of at least one other flag.

In this example, to use `foo`, one must also use `bar` or `baz`:

```typescript
Constraints.flag("foo").is.dependentOn("bar", "baz");
```

Use `combinationOf()` to declare a set of flags to be evaluated together instead of separately.

Consider this example, which indicates that `foo` can only be used if either `bar` is used, or both `baz1` and `baz2` are used:

```typescript
Constraints.flag("foo").is.dependentOn("bar", Constraints.combinationOf("baz1", "baz2"));
```

**`.exclusiveWith(name1, name2, ...)`**

Indicate that the constrained flags cannot be used if any of the flags specified here are also used.

In this example, `foo` cannot be used with `bar` or `baz`. Note that `bar` and `baz` are _not_ constrained relative to each other.

```typescript
Constraints.flag("foo").is.exclusiveWith("bar", "baz");
```

Use `combinationOf()` to declare a set of flags to be evaluated together instead of separately.

Consider this example, which indicates that `foo` cannot be used if either `bar` is used, or both `baz1` and `baz2` are used:

```typescript
Constraints.flag("foo").is.exclusiveWith("bar", Constraints.combinationOf("baz1", "baz2"));
```

**`.mutuallyDependent()`**

Indicate that the constrained flags must be used either all together or not at all.

In this example, `foo` and `bar` must be used together or not at all:

```typescript
Constraints.flags("foo", "bar").are.mutuallyDependent();
```

**`.mutuallyExclusive()`**

Indicate that at most one of the constrained flags may be used.

In this example, `foo` and `bar` cannot both be used:

```typescript
Constraints.flags("foo", "bar").are.mutuallyExclusive();
```

**`.requiredAll()`**

Indicate that all the constrained flags must always be used.

In this example, `foo` and `bar` are both required flags.

```typescript
Constraints.flags("foo", "bar").are.requiredAll();
```

**`.requiredAny()`**

Indicate that at least one of the constrained flags must be used.

In this example, you must use at least one of the flags, `foo`, `bar`, or `baz`:

```typescript
Constraints.flags("foo", "bar", "baz").are.requiredAny();
```

**`.requiredAtLeastN(n)`**

Indicate that at least N of the constrained flags must be used.

In this example, you must use at least two of the flags, `foo`, `bar`, or `baz`:

```typescript
Constraints.flags("foo", "bar", "baz").are.requiredAtLeastN(2);
```

**`.requiredAtMostN(n)`**

Indicate that no more than N of the constrained flags must be used.

In this example, you must use no more than two of the flags, `foo`, `bar`, or `baz`:

```typescript
Constraints.flags("foo", "bar", "baz").are.requiredAtMostN(2);
```

**`.requiredExactlyN(n)`**

Indicate that exactly N of the constrained flags must be used.

In this example, you must use exactly two of the flags, `foo`, `bar`, or `baz`:

```typescript
Constraints.flags("foo", "bar", "baz").are.requiredExactlyN(2);
```

#### Conditionals

Constraints can be made conditional on the satisfaction of certain criteria.

**`.when`/`.unless`**

Act as openers for conditions on constraints. `.unless` is equivalent to "when not".

```typescript
Constraints.flag("foo").is.requiredAll().when.thisIsTrue(someFn);
Constraints.flag("bar").is.requiredAll().unless.thisIsTrue(someOtherFn);
```

**`.and`/`.or`**

Logical operators for conditions.

By default, logical conditions are evaluated from left to right, as in the following example which may be thought of as `(fn1 || fn2) && fn3`:

```typescript
Constraints.flag("foo")
  .is.requiredAll()
  .when.thisIsTrue(fn1)
  .or.thisIsTrue(fn2)
  .and.thisIsTrue(fn3);
```

However, additional `.when` or `.unless` clauses may be used to define groups within the expression, as in this example which may be thought of as `fn1 || (fn2 && fn3)`:

```typescript
Constraints.flag("foo")
  .is.requiredAll()
  .when.thisIsTrue(fn1)
  .or.when.thisIsTrue(fn2)
  .and.thisIsTrue(fn3);
```

**`.allFlagCriteriaSatisfied(flagTester)`**

Accepts an object whose keys are flag names and whose properties are methods that accept the flag value and return a boolean. Satisfied if all methods return true.

In this example, `foo` and `bar` are mutually exclusive if `baz1` is equal to `5` AND `baz2` is equal to `7`:

```typescript
Constraints.flags("foo", "bar")
  .are.mutuallyExclusive()
  .when.allFlagCriteriaSatisfied({
    baz1: (v) => v === 5,
    baz2: (v) => v === 7,
  });
```

**`.anyFlagCriterionSatisfied(flagTester)`**

Accepts an object whose keys are flag names and whose properties are methods that accept the flag value and return a boolean. Satisfied if any method returns true.

In this example, `foo` and `bar` are mutually exclusive if `baz1` is equal to `5` OR `baz2` is equal to `7`:

```typescript
Constraints.flags("foo", "bar")
  .are.mutuallyExclusive()
  .when.anyFlagCriterionSatisfied({
    baz1: (v) => v === 5,
    baz2: (v) => v === 7,
  });
```

**`.thisIsTrue(flagTester)`**

Accepts a method that accepts a mapping of flag names to values, and returns a boolean. Satisfied if the method returns true.

In this example, `foo` and `bar` are mutually exclusive if `baz1` is equal to `baz2`:

```typescript
Constraints.flags("foo", "bar")
  .are.mutuallyExclusive()
  .when.thisIsTrue((flags) => flags.baz1 === flags.baz2);
```

---

## Topics

As CLIs grow it can be useful to nest commands within topics. This is supported simply by placing command files in subdirectories. For example, with the Salesforce CLI there is a topic `sf config` with commands like `sf config set` and `sf config get`. The directory structure looks like this:

```
package.json
src/
└── commands/
    └── config/
        ├── index.ts
        ├── set.ts
        └── get.ts
```

The help descriptions will be the description of the first command within a directory. If you'd like to customize the help description, add it to the `package.json` like so:

```js
{
  "oclif": {
    "topics": {
      "apps:favorites": { "description": "manage favorite apps" },
      "config": { "description": "manage heroku config variables" },
    }
  }
}
```

Subtopics can be created by making subdirectories within topic directories, but for UX reasons it's generally discouraged to go more than 1 or 2 levels deep even for the largest CLIs.

### Topic Separators

By default, topics will be separated with colons, e.g. `my:awesome:command`. However, you have the option to use spaces if you prefer, e.g. `my awesome command`.

To do this, simply set the `topicSeparator` property in the oclif section of your package.json

```json
{
  "oclif": {
    "topicSeparator": " "
  }
}
```

Currently colons (`":"`) and spaces (`" "`) are the only supported topic separators.

---

## Aliases

### Command Aliases

Aliases let you define a string that maps to a command. This command can be run as `mycli config`, `mycli config:index`, or `mycli config:list`:

```js
import { Command, Flags } from "@oclif/core";

export class ConfigIndex extends Command {
  static aliases = ["config:index", "config:list"];
}
```

By default, aliases find the "real" command and just work. If you're providing command aliases for backward compatibility but prefer users to use the "real" command, set `deprecateAliases` to `true` to warn users about the correct name

```js
export class ConfigIndex extends Command {
  static aliases = ["config:index", "config:list"];
  static deprecateAliases = true;
}
```

### Flag Aliases

Like command aliases, but on an individual flag. You can alias the name and short character, and optionally emit warnings when aliased names are used.

```js
export class ConfigIndex extends Command {
  static flags = {
    "new-name": Flags.boolean({
      char: "c",
      aliases: ["old-name", "o"],
      deprecateAliases: true,
    }),
  };
}
```

### Bin Aliases

Creating a CLI that responds to different names or "aliases" is easy, simply add a `binAliases` property to your CLI's `oclif` property in `package.json`:

```json
{
  "name": "mycli",
  "version": "0.0.0",
  "description": "My CLI",
  "main": "bin/run.js",
  "bin": {
    "mycli": "./bin/run.js",
    "mycli-alias": "./bin/run.js"
  },
  "oclif": {
    "binAliases": ["mycli", "mycli-alias"]
  }
}
```

Adding this property allows your CLI to respond to either of those names, and is used during the bundling and building process when shipping your CLI. Note that the `bin` section was also modified to include both aliases, which is how npm creates bin aliases. To create a unified experience, regardless of the installation method, a CLI author must change both to match. Bin aliases also play nicely with `@oclif/plugin-autocomplete`, so typing an alias and using autocomplete is the same experience as using the original name.

---

## Configuring Your CLI

You can configure the behavior of oclif inside your CLI or plugin's package.json or using an rc file.

If you use the `package.json`, all of the configuration options should be placed under the `oclif` section. For example:

```json
{
  "name": "my-cli",
  "version": "1.2.3",
  "dependencies": {
    "@oclif/core": "^3"
  },
  "oclif": {
    "bin": "mycli",
    "dirname": "mycli",
    "commands": "./dist/commands",
    "topicSeparator": " "
  }
}
```

If you'd like to use an rc file, then you do not need to put the configuration under `oclif`. For instance:

```javascript
//.oclifrc.js

module.exports = {
  bin: "mycli",
  dirname: "mycli",
  commands: "./dist/commands",
  topicSeparator: " ",
};
```

The following rc files are supported:

```
.oclifrc
.oclifrc.json
.oclifrc.js
.oclifrc.mjs
.oclifrc.cjs
oclif.config.js
oclif.config.mjs
oclif.config.cjs
```

Here's a list of all the options that you can configure.

| Property | Description |
| --- | --- |
| `additionalHelpFlags` | Array of flags that should trigger help output in addition to `--help` |
| `additionalVersionFlags` | Array of flags that should trigger version output in addition to `--version` |
| `aliases` | Aliases for the plugin. This is used to support legacy plugins that have been renamed |
| `bin` | CLI bin name (e.g. `sf`, `heroku`, `git`, etc...) |
| `binAliases` | An array of strings that will all execute the CLI's bin. See [Aliases](#aliases) |
| `dirname` | Directory name to use when determining CLI's config, cache, and data directories. |
| `commands` | Where oclif can find command classes. See [Command Discovery Strategies](#command-discovery-strategies) |
| `description` | Description of your plugin or CLI to show in help |
| `devPlugins` | List of plugins that will only be loaded in development. See [Plugins](#plugins) |
| `exitCodes` | Configured exit codes. See [Exit Codes](#exit-codes) section below |
| `flexibleTaxonomy` | Set to true to enable [flexible taxonomy](#flexible-taxonomy) |
| `helpClass` | Location of compiled [custom help class](#custom-help-classes) |
| `helpOptions` | Settings for configuring behavior of help output. See [Help Options](#help-options) section below |
| `hooks` | Register your plugin or CLI's hooks. See [hooks](#hooks) |
| `jitPlugins` | Register plugins that can be installed just in time. See [Just-in-Time Plugin Installation](#just-in-time-plugin-installation) |
| `plugins` | List of plugins that should be loaded. See [Plugins](#plugins) |
| `state` | Set the state of your CLI or plugin to be shown in help (e.g. `beta` will show `This CLI is in beta`) |
| `theme` | Path to theme file to include with your CLI. See [Themes](#themes) |
| `topicSeparator` | The separator to use between topics - only colons (`":"`) and spaces (`" "`) are supported |
| `topics` | Define your CLI's topics. See [Topics](#topics) |

### Exit Codes

You can configure the desired exit codes for the following errors:

- `default` - default exit code for any error.
- `failedFlagParsing` - exit code when oclif fails to parse a flag's value.
- `failedFlagValidation` - exit code when a flag fails its own validation.
- `invalidArgsSpec` - exit code when a command defines an invalid `args` configuration.
- `nonExistentFlag` - exit code when user provides a non-existent flag.
- `requiredArgs` - exit code when user fails to provide a required arg.
- `unexpectedArgs` - exit code when user provides unexpected args to a command.

### Help Options

You can configure the behavior of the help output with the following:

- `docopts` - Use docopts as the usage. Defaults to true.
- `flagSortOrder` - Order in which to sort flags in help output. Can be `alphabetical` (default) or `none` (flags will appear in the order they were defined).
- `hideAliasesFromRoot` - If true, hide command aliases from the root help output. Defaults to false.
- `hideCommandSummaryInDescription` - By default, the command summary is shown at the top of the help and as the first line in the command description. Repeating the summary in the command description improves readability especially for long command help output. If there is no `command.summary`, the first line of the description is treated as the summary. Some CLIs, especially with very simple commands, may not want the duplication.
- `maxWidth` - Maximum column width of the help output.
- `sections` - Only show the help for the specified sections. Defaults to all sections.
- `sendToStderr` - By default, the help output is sent to stdout. If this is true, it will be sent to stderr.
- `showFlagNameInTitle` - By default, titles show flag values as `<value>`. Some CLI developers may prefer titles to show the flag name as the value. i.e. `--myflag=myflag` instead of `--myflag=<value>`. An individual flag can set this using `flag.helpValue=flag.name`.
- `showFlagOptionsInTitle` - By default, option values on flags are shown in the flag's description. This is because long options list ruin the formatting of help. If a CLI knows all commands will not do this, it can be turned off at a help level using this property. An individual flag can set this using `flag.helpValue=options.join('|')`.
- `stripAnsi` - Strip ansi characters from help output to remove all formatting.
- `usageHeader` - Override the header for the `USAGE` section.

If you want to further customize help, you can implement a [Custom Help Class](#custom-help-classes).

---

## Command Discovery Strategies

When oclif loads a plugin it must find all the commands within that plugin that can be executed. There are three strategies for discovering these commands:

1. `pattern` - this is the default behavior that finds commands based on glob patterns.
2. `explicit` - find commands that are exported from a specified file.
3. `single` - CLI contains a single command executed by top-level bin.

### `pattern` Strategy

The `pattern` strategy tells oclif to use a predefined set of globs to find command files in a specified directory. This is the default behavior of oclif unless otherwise stated.

Plugins can point the `commands` property to a directory

```json
{
  "oclif": {
    "commands": "./dist/commands"
  }
}
```

This will tell oclif to look for commands in that directory (this is skipped if an `oclif.manifest.json` is present)

Alternatively, you can set this configuration which will do the exact same thing:

```json
{
  "oclif": {
    "commands": {
      "strategy": "pattern",
      "target": "./dist/commands"
    }
  }
}
```

You also have the ability to set `globPatterns`, which override the glob patterns that oclif uses when searching for command files:

```json
{
  "oclif": {
    "commands": {
      "strategy": "pattern",
      "target": "./dist/commands",
      "globPatterns": [
        "**/*.+(js|cjs|mjs|ts|tsx|mts|cts)",
        "!**/*.+(d.*|test.*|spec.*|helpers.*)?(x)"
      ]
    }
  }
}
```

This is useful if you like to put test or helper files in the same directory as your command files.

### `explicit` Strategy

The `explicit` strategy tells oclif to import commands from a single file. In this case the `target` is the file that exports the commands and `identifier` is the name of the export (defaults to `default`).

To use this you would add a new file (e.g. `src/commands.ts`) and then add this configuration to the package.json

```json
{
  "oclif": {
    "commands": {
      "strategy": "explicit",
      "target": "./dist/index.js",
      "identifier": "COMMANDS"
    }
  }
}
```

`src/index.ts` would then need to have an export with the same name as the `identifier` (if not set, it defaults to `default`) that's an object of command names to command classes, e.g.

```typescript
import Hello from "./commands/hello";
import HelloWorld from "./commands/hello/world";

export const COMMANDS = {
  hello: Hello,
  "hello:world": HelloWorld,
  howdy: Hello, // alias the `hello` command to `howdy`
};
```

The `explicit` strategy is useful to those who can't rely on file paths because they've bundled their code (see [Bundling](#bundling)) but it can also be used if you simply prefer to be more explicit about your commands instead of relying on oclif "magically" finding commands from the file system.

It can also be leveraged to create or modify commands at runtime (e.g. internationalize messages at runtime or add flags to a command based on an API spec - see [Dynamic Commands](#dynamic-commands) below).

#### Hooks with the explicit strategy

Hooks can also be defined using the `explicit` strategy:

```json
"oclif": {
    "hooks": {
      "init": {
        "target": "./dist/index.js",
        "identifier": "INIT_HOOK"
      }
    }
}
```

```typescript
// src/index.ts
import Hello from "./commands/hello";
import HelloWorld from "./commands/hello/world";
export { default as INIT_HOOK } from "./hooks/init/init.js";

export const COMMANDS = {
  hello: Hello,
  "hello:world": HelloWorld,
  howdy: Hello, // alias the `hello` command to `howdy`
};
```

That configuration is essentially telling oclif to look for an `INIT_HOOK` export inside of `./dist/index.js`

#### Bundling

**Bundling is not supported** given the endless number of tools + configurations that could be used. But if you choose to use a bundler, like `esbuild`, there are a couple hard requirements - you must have a package.json in your root directory and a `bin/run` or `bin/run.js` bin script. _This means that you will not be able to successfully bundle your entire CLI (src code, package.json, node_modules, etc) into a single file._

#### Dynamic Commands

You can also use the `explicit` strategy if you want to manipulate or create commands at runtime. Please note that such usage of the `explicit` strategy **cannot** be used with an `oclif.manifest.json`, which will have significant performance implications for your CLI in production.

Example:

```typescript
// src/index.ts
import { Command, Flags } from "@oclif/core";

import Hello from "./commands/hello";
import HelloWorld from "./commands/hello/world";

const dynamicCommands: Record<string, Command.Class> = {};
if (process.env.DYNAMIC_COMMAND) {
  dynamicCommands[process.env.DYNAMIC_COMMAND] = class extends Command {
    static flags = {
      flag1: Flags.boolean({ description: "flag1 description" }),
    };

    async run(): Promise<void> {
      const { flags } = await this.parse(this.constructor as Command.Class);
      this.log("hello from", this.id, flags);
    }
  };
}

export const COMMANDS = {
  hello: Hello,
  "hello:world": HelloWorld,
  ...dynamicCommands,
};
```

```
❯ DYNAMIC_COMMAND=foo:bar:baz bin/run.js foo bar baz --flag1
hello from foo:bar:baz { flag1: true }
```

### `single` Strategy

The `single` strategy tells oclif that this CLI contains a single command that can be executed by the `bin/run.js` (e.g. `ls` or `cat`).

```json
{
  "oclif": {
    "commands": {
      "strategy": "single",
      "target": "./dist/index.js"
    }
  }
}
```

In this example, `./dist/index.js` exports the command class.

#### Single Command CLI

Sometimes you may want your CLI's executable to also be the only command, similar to many bash utilities like `ls` or `cat`. To support this, put your command logic into `src/index.ts` and add the following to the oclif section of your package.json:

```json
{
  "oclif": {
    "commands": {
      "strategy": "single",
      "target": "./dist/index.js"
    }
  }
}
```

where `./dist/index.js` is a file that exports a `Command` class.

### Note about `oclif.manifest.json`

For all strategies, the `oclif.manifest.json` will be used to load the commands instead of the default behavior of the strategy.

---

## The Config Object

Inside a command, `this.config` provides access to the `Config` class, which contains useful properties and methods you can use in your command. Here is a list of its methods and properties:

- **name** - name of CLI
- **version** - Version of the CLI.
- **pjson** - Parsed CLI `package.json`.
- **bin** - CLI bin name
- **cacheDir** - CLI cache directory
  - macOS: `~/Library/Caches/mycli`
  - Unix: `~/.cache/mycli`
  - Windows: `%LOCALAPPDATA%\mycli`
  - Can be overridden with `<CLI>_CACHE_HOME`, where `<CLI>` is the name of your CLI.
  - On linux systems, you can use `XDG_CACHE_HOME` to override
- **configDir** - CLI config directory
  - Unix: `~/.config/mycli`
  - Windows: `%LOCALAPPDATA%\mycli`
  - Can be overridden with `<CLI>_CONFIG_HOME`, where `<CLI>` is the name of your CLI.
  - On linux systems, you can use `XDG_CONFIG_HOME` to override
- **dataDir** - CLI data directory
  - Unix: `~/.data/mycli`
  - Windows: `%LOCALAPPDATA%\mycli`
  - Can be overridden with `<CLI>_DATA_HOME`, where `<CLI>` is the name of your CLI.
  - On linux systems, you can use `XDG_DATA_HOME` to override
- **dirname** - dirname used with `cacheDir|configDir|dataDir`. Can be overridden in `package.json`.
- **errlog** - path to error log inside of `cacheDir`
- **home** - user home directory
- **platform** - operating system `darwin|linux|win32`
- **arch** - process architecture `x64|x86`
- **shell** - current shell in use
- **userAgent** - user-agent intended for http calls. example: `mycli/1.2.3 (darwin-x64) node-9.0.0`
- **windows** - boolean
- **npmRegistry** - current npm registry to use with the plugins plugin
- **plugins** - loaded plugins
- **commands** - all commands in CLI
- **default** - default cli command
- **topics** - all topics in CLI
- **commandIDs** - string IDs of all commands
- **async runHook(event, opts)** - trigger a hook
- **async runCommand(id, opts)** - Run a command
- **scopedEnvVar(key)** - Return the value of a scoped env var (e.g. `<CLI>_NPM_REGISTRY`)
- **scopedEnvVarKey(key)** - Return the name of a scoped env var (e.g. `<CLI>_NPM_REGISTRY`)
- **scopedEnvVarTrue(key)** - Return true/false value of scoped env var (e.g. `<CLI>_NPM_REGISTRY`)

### Custom User Configuration

Often it's useful to have a custom configuration for your users. One way to implement this is to read a `config.json` file from the CLI's config directory:

```typescript
import { Command } from "@oclif/core";
import * as fs from "fs-extra";
import * as path from "path";

export class extends Command {
  async run() {
    const userConfig = await fs.readJSON(
      path.join(this.config.configDir, "config.json")
    );

    this.log("User config:");
    console.dir(userConfig);
  }
}
```

To share this logic between different commands, use a [base class](#custom-base-class).

---

## Custom Base Class

Use inheritance to share functionality between common commands. Here is an example of a command base class that has some common shared flags.

For large CLIs with multiple plugins, it's useful to put this base class into its own npm package to be shared.

```typescript
// src/baseCommand.ts
import { Command, Flags, Interfaces } from "@oclif/core";

export type Flags<T extends typeof Command> = Interfaces.InferredFlags<
  (typeof BaseCommand)["baseFlags"] & T["flags"]
>;
export type Args<T extends typeof Command> = Interfaces.InferredArgs<T["args"]>;

export abstract class BaseCommand<T extends typeof Command> extends Command {
  // add the --json flag
  static enableJsonFlag = true;

  // define flags that can be inherited by any command that extends BaseCommand
  static baseFlags = {
    "log-level": Flags.option({
      default: "info",
      helpGroup: "GLOBAL",
      options: ["debug", "warn", "error", "info", "trace"] as const,
      summary: "Specify level for logging.",
    })(),
  };

  protected flags!: Flags<T>;
  protected args!: Args<T>;

  public async init(): Promise<void> {
    await super.init();
    const { args, flags } = await this.parse({
      flags: this.ctor.flags,
      baseFlags: (super.ctor as typeof BaseCommand).baseFlags,
      enableJsonFlag: this.ctor.enableJsonFlag,
      args: this.ctor.args,
      strict: this.ctor.strict,
    });
    this.flags = flags as Flags<T>;
    this.args = args as Args<T>;
  }

  protected async catch(err: Error & { exitCode?: number }): Promise<any> {
    // add any custom logic to handle errors from the command
    // or simply return the parent class error handling
    return super.catch(err);
  }

  protected async finally(_: Error | undefined): Promise<any> {
    // called after run and catch regardless of whether or not the command errored
    return super.finally(_);
  }
}

// src/commands/my-command.ts

export default class MyCommand extends BaseCommand<typeof MyCommand> {
  static summary = "child class that extends BaseCommand";

  static examples = [
    "<%= config.bin %> <%= command.id %>",
    "<%= config.bin %> <%= command.id %> --json",
    "<%= config.bin %> <%= command.id %> --log-level debug",
  ];

  static flags = {
    name: Flags.string({
      char: "n",
      summary: "Name to print.",
      required: true,
    }),
  };

  public async run(): Promise<Flags<typeof MyCommand>> {
    for (const [flag, value] of Object.entries(this.flags)) {
      this.log(`${flag}: ${value}`);
    }

    return this.flags;
  }
}
```

---

## Flag Inheritance

There are some instances where you might want to define a flag once for all of your commands. In this case you can add a base flag to an abstract base `Command` class. For example,

```typescript
import { Command, Flags } from "@oclif/core";

export abstract class BaseCommand extends Command {
  static baseFlags = {
    interactive: Flags.boolean({
      char: "i",
      description: "Run command in interactive mode",
      // Show this flag under a separate GLOBAL section in help.
      helpGroup: "GLOBAL",
    }),
  };
}
```

Any command that extends `BaseCommand` will now have an `--interactive` flag on it.

If you are going to stack multiple layers of abstract `Command` classes, then you must spread the `baseFlags` to ensure that the flags are properly inherited. For example,

```typescript
import { Command, Flags } from "@oclif/core";

export abstract class FirstBaseCommand extends Command {
  static baseFlags = {
    interactive: Flags.boolean({
      char: "i",
      description: "Run command in interactive mode",
      // Show this flag under a separate GLOBAL section in help.
      helpGroup: "GLOBAL",
    }),
  };
}

export abstract class SecondBaseCommand extends FirstBaseCommand {
  static baseFlags = {
    ...FirstBaseCommand.baseFlags,
    "log-level": Flags.option({
      default: "info",
      description: "Specify log level",
      helpGroup: "GLOBAL",
      options: ["debug", "warn", "error", "info", "trace"] as const,
      summary: "Specify level for logging.",
      char: "l",
    })(),
  };
}

export abstract class ThirdBaseCommand extends SecondBaseCommand {
  static baseFlags = {
    ...SecondBaseCommand.baseFlags,
    verbose: Flags.boolean({
      description: "Show verbose output.",
      char: "v",
    }),
  };
}
```

---

## Hooks

oclif exposes lifecycle event hooks such as `init` and `command_not_found`. In addition to these built-in events, you can create your own events and allow commands/plugins to watch for these custom events. It's a great way to allow multiple plugins to interact with each other.

Multiple hooks are run in parallel. **This behavior may change in a future release.**

A basic hook looks like the following in TypeScript:

```typescript
import { Hook } from "@oclif/core";

const hook: Hook.Init = async function (options) {
  console.log(`example init hook running before ${options.id}`);
};

export default hook;
```

The hook must also be declared with the event's name and hook's file path under oclif's settings in `package.json`:

```json
"oclif": {
  "commands": "./lib/commands",
  "hooks": {
    "init": "./lib/hooks/init/example"
  }
}
```

Multiple hooks of the same event type can be declared with an array.

```json
"oclif": {
  "commands": "./lib/commands",
  "hooks": {
    "init": [
      "./lib/hooks/init/example",
      "./lib/hooks/init/another_hook"
    ]
  }
}
```

You can create hooks with `oclif generate hook myhook --event=init`.

### Lifecycle Events

- `init` - runs when the CLI is initialized before a command is found to run
- `prerun` - runs after `init` and after the command is found, but just before running the command itself
- `command_not_found` - runs if a command is not found before the error is displayed
- `command_incomplete` - runs if a command is not found but it is a partial of an existing command. Only works if [flexible taxonomy](#flexible-taxonomy) is enabled. Useful for instances where you'd like to present a prompt with all the matching commands.
- `jit_plugin_not_installed` - runs if a command from a [JIT plugin](#just-in-time-plugin-installation) is executed but the plugin isn't installed yet.
- `preparse` - runs before flags and args are parsed and validated. Useful if you need to manipulate the input. This can only be implemented by the root CLI.
- `postrun` - runs after the command only if the command finishes with no error
- `finally` - runs after the command finishes, regardless of the command's exit status

### Custom Events

Custom events are just like lifecycle events, but you need to call `this.config.runHook()` to fire the event.

For example, you could define an analytics post function that you will run in your command after submitting analytics telemetry. First define:

**src/hooks/analytics/post.ts**

```typescript
const hook = async function (options: { id: string }) {
  // code to post options.id to analytics server
};

export default hook;
```

**package.json**

```js
  "oclif": {
    "commands": "./lib/commands",
    "hooks": {
      "analytics": "./lib/hooks/analytics/post"
    },
  },
```

Then in any command you want to trigger the event:

```js
export class extends Command {
  async run() {
    // emit analytics
    await this.config.runHook('analytics', {id: 'my_command'})
  }
}
```

If you need to exit during a hook, use `options.context.error()` or `options.context.exit()`. Throwing an `Error` will not cause the CLI to exit - this is to prevent issues such as a single plugin's `init` hook causing a CLI to immediately fail on every command execution.

---

## JSON Output

If you want to use the `--json` flag to return JSON output to the user, then you can set the `enableJsonFlag` property on the `Command` class.

When this property is set and the user supplies the `--json` flag, the command will suppress all logs and instead log the return value of the command's `run` method to the console in JSON format. **Note:** log suppression will only work if you use the logging methods on the `Command` class instance. In other words, `this.log` will be automatically suppressed but `console.log` will not be.

```typescript
import { Command } from "@oclif/core";
export class HelloCommand extends Command {
  public static enableJsonFlag = true;
  public async run(): Promise<{ message: string }> {
    this.log("hello, world!");
    return { message: "hello, world!" };
  }
}
```

```bash
$ my-cli hello
hello, world!
```

```bash
$ my-cli hello --json
{
  "message": "hello, world!"
}
```

---

## Error Handling

oclif handles intentionally - and unintentionally - thrown errors in two places. First in the `Command.catch` method and then, finally, in the `bin/run.js` `catch` handler where the Error is printed and the CLI exits. This error flow makes it possible for you to control and respond to errors that occur in your CLI as you see fit.

### Error Handling in the `catch` method

Every `Command` instance has a `catch` method that is called when an error occurs throughout the course of a command run. This method handles the edge case of users asking for help or version output, if applicable, otherwise, it re-throws the error. You can extend or overwrite the `catch` method in your command class.

```js
import { Command, flags } from "@oclif/core";

export default class Hello extends Command {
  async catch(error) {
    // do something or
    // re-throw to be handled globally
    throw error;
  }
}
```

If this type of error handling is being implemented across multiple commands consider using a [Custom Base Class](#custom-base-class) for your commands and overriding the `catch` method.

### bin/run.js `catch` handler

Every oclif CLI has a `./bin/run.js` file that is the entry point of command invocation. Errors that occur in the CLI, including re-thrown errors from a Command, are caught and handled by oclif's `handle` function, which displays the error to the user.

If you generated your CLI using `oclif generate`, then you will see an `execute` function that's responsible for running the CLI and catching any errors. You can, however, implement this yourself if you need to customize the error handling.

Here's the generic `bin/run.js` that comes with `oclif generate`:

```javascript
#!/usr/bin/env node

import { execute } from "@oclif/core";

await execute({ dir: import.meta.url });
```

To customize error handling, you'll want to use oclif's `run` function instead of `execute`:

```javascript
#!/usr/bin/env node

import { run, handle, flush } from "@oclif/core";

await run(process.argv.slice(2), import.meta.url)
  .catch(async (error) => handle(error))
  .finally(async () => flush());
```

The `catch` handler can be swapped for any function that receives an error argument. If you choose to implement your own handler here, it's still recommended to delegate finally to the `handle` function for clean-up and exiting logic.

```js
.catch((error) => {
  // do any extra work with error
  return handle(error);
})
```

---

## Custom Help Classes

Out of the box oclif provides a great help experience for CLIs. Users can invoke help with the `--help` flag.

```
$ my-cli login --help
```

If you want your CLI to have an explicit `help` command, add `@oclif/plugin-help` as an oclif plugin in your config.

```
$ my-cli help
```

### Custom Help

To get started, first define the filepath to your help class in oclif's config in package.json. This is a relative path to the help class, without a file extension.

For this example, the help class will be created in a file at "[project root]/src/help.ts".

```json
{
  "oclif": {
    "helpClass": "./dist/help"
  }
}
```

From here there are two paths, implement the `HelpBase` abstract class yourself or overwrite the parts of the default `Help` class you want to customize (ex: how command usage is displayed). The latter approach is recommended, but both are covered below.

### Extending the `HelpBase` class

The `HelpBase` abstract class provides a starting point requiring the minimum needed methods implemented to be compatible with oclif.

```TypeScript
import {Command, HelpBase} from '@oclif/core';

export default class CustomHelp extends HelpBase {
  showHelp(args: string[]) {
    console.log('This will be displayed in multi-command CLIs')
  }

  showCommandHelp(command: Command.Loadable) {
    console.log('This will be displayed in single-command CLIs')
  }
}
```

The `showHelp` method is called by oclif to display help in multi-command CLIs, while `showCommandHelp` is called directly for single-command CLIs.

The class is instantiated with a `config` property that provides helpful context for constructing your custom output.

### Extending the default `Help` class

The default `Help` class provides many method "hooks" that make it easy to override the particular parts of help's output you want to customize.

```TypeScript
import {Command, Help, Interfaces} from '@oclif/core'

export default class MyHelpClass extends Help {
  // acts as a "router"
  // and based on the args it receives
  // calls one of showRootHelp, showTopicHelp,
  // the formatting for an individual command
  formatCommand(command: Command.Loadable): string {}

  // the formatting for a list of commands
  formatCommands(commands: Command.Loadable[]): string {}

  // displayed for the root help
  formatRoot(): string {}

  // the formatting for an individual topic
  formatTopic(topic: Interfaces.Topic): string {}

  // the default implementations of showRootHelp
  // showTopicHelp and showCommandHelp
  // will call various format methods that
  // provide the formatting for their corresponding
  // help sections;
  // these can be overwritten as well

  // the formatting responsible for the header
  // the formatting for a list of topics
  protected formatTopics(topics: Interfaces.Topic[]): string {}

  // display help for a command
  showCommandHelp(command: Command.Loadable): void {}

  // or showCommandHelp
  showHelp(args: string[]): void {}

  // display the root help of a CLI
  showRootHelp(): void {}

  // display help for a topic
  showTopicHelp(topic: Interfaces.Topic): void {}
}

```

To start experimenting, define `showCommandHelp` in your custom help class and change the output.

```TypeScript
import {Command, Help} from '@oclif/core';

export default class MyHelpClass extends Help {
  public showCommandHelp(command: Command.Loadable) {
    console.log('Display my custom command help!')
  }
}
```

Then run help for any command.

```
$ my-cli login --help
Display my custom command help!
```

---

## Themes

oclif supports themes that you can ship with your CLI, which users can then override if they choose.

By default, the theme only applies to help and JSON output but you can extend the theme for your own purposes if you want. See [Extending Themes](#extending-themes) below.

### theme.json

The theme file takes the following shape:

```json
{
  "bin": "white",
  "command": "cyan",
  "commandSummary": "white",
  "dollarSign": "white",
  "flag": "white",
  "flagDefaultValue": "blue",
  "flagOptions": "white",
  "flagRequired": "red",
  "flagSeparator": "white",
  "json": {
    "brace": "magenta",
    "bracket": "magenta",
    "colon": "dim",
    "comma": "dim",
    "key": "yellow",
    "string": "green",
    "number": "green",
    "boolean": "green",
    "null": "red"
  },
  "sectionDescription": "white",
  "sectionHeader": "underline",
  "topic": "white",
  "version": "white"
}
```

### Supported Theme Properties

As mentioned, the theme only applies to help and JSON output by default. The following properties can be used:

- `alias`: the aliases under the `ALIASES` section
- `bin`: the name of your CLI's executable (e.g. `sf`, `heroku`)
- `command`: the command's name
- `commandSummary`: the command's summary
- `dollarSign`: the `$` printed before `examples` and `usage`
- `flag`: flag names and short characters
- `flagDefaultValue`: the `[default: X]` shown on flags with a default
- `flagOptions`: the valid options for a flag
- `flagRequired`: the `(required)` that shows on required flags
- `flagSeparator`: the `,` that separates the short char and long flag names (e.g. `-f, --foo`)
- `json`: the theme for JSON output
  - `brace`: the `[` and `]`
  - `bracket`: the `{` and `}`
  - `colon`: the `:`
  - `comma`: the `,`
  - `key`: all keys
  - `string`: string values
  - `number`: number values
  - `boolean`: boolean values
  - `null`: null values
- `sectionDescription`: the text inside of each section (e.g. everything under `DESCRIPTION`)
- `sectionHeader`: the section header (e.g. `DESCRIPTION`)
- `topic`: the topics under the `TOPICS` section
- `version`: the `VERSION` section that shows under the root help (e.g. `sf --help`)

The values for each of these must be one of the following:

- a hex code, e.g. `#FF0000`
- a rgb, e.g. `rgb(255,255,255)`
- a standard ANSI color (see https://github.com/chalk/chalk/#styles)

Any invalid values will be ignored.

### Shipping a Theme

Shipping a theme with your CLI is very simple.

First you need to create a new theme file (see above) in your CLI. Then, in your package.json, you just need to tell oclif where to find that file:

```json
{
  "files": ["/theme.json", "/oclif.manifest.json", "/dist"],
  "oclif": {
    "theme": "theme.json"
  }
}
```

It's important that you also add the file to the list of `files` so that it will be packed with your CLI whenever you publish to npm.

### Overriding Themes

If you've shipped a theme with your CLI, users can then override the theme by creating their own `theme.json` in the config directory of your CLI (`~/.config/<CLI>` on unix, `%LOCALAPPDATA%\<CLI>` on windows.)

Users can specify one or all of the theme properties in their own `theme.json`, meaning that they can choose to only override a single property of the default theme.

### Disabling Themes

Themes can be disabled by using the `<CLI>_DISABLE_THEME` environment variable.

### Extending Themes

By default oclif only uses the theme for the help output but you can use the theme for other purposes if you desire. For instance maybe you'd like to log colorized `info:` logs to the user during a command:

```typescript
import { Command, ux } from "@oclif/core";

export default class Hello extends Command {
  public async run(): Promise<void> {
    this.info("starting process!");
    // do some stuff...
    this.info("still making progress!");
    // do some more stuff...
    this.info("process complete!");
  }

  public info(msg: string): void {
    this.log(ux.colorize(this.config.theme?.info, "info:"), msg);
  }
}
```

---

## User Experience

oclif's philosophy is that developers should be free to design any user experience they want for their users. In other words, oclif tries hard to not make any UX decisions for you.

Many times oclif utilizes [hooks](#hooks) whenever a user experience is required (e.g. the provided command isn't found). That way, you can design the exact experience you want your users to have. In the case of error handling, you're able to [override](#error-handling) oclif's default behavior.

But to make it easy for you, `@oclif/core` exports a `ux` module that offers a small number of tools to implement your desired user experience.

If you need more complex user experiences, the following libraries are suggested:

- For prompts: inquirer
- For spinners: ora
- For progress bars: cli-progress
- For tables: tty-table, cliui
- For trees: object-treeify
- For colored JSON: color-json
- For notifications: node-notifier
- For links: terminal-link
- For rendering react components: ink

---

## Logging

By default oclif uses the `debug` package to generate debug logs that can be viewed using the `DEBUG` environment variable. To see all the logs, you can set `DEBUG=oclif*`.

You can also provide oclif with a custom logger, if you prefer for oclif's logs to be sent to that instead of `debug`.

This is the interface that your logger must match:

```typescript
export type Logger = {
  debug: (formatter: unknown, ...args: unknown[]) => void;
  error: (formatter: unknown, ...args: unknown[]) => void;
  info: (formatter: unknown, ...args: unknown[]) => void;
  trace: (formatter: unknown, ...args: unknown[]) => void;
  warn: (formatter: unknown, ...args: unknown[]) => void;
  child: (namespace: string) => Logger;
  namespace: string;
};
```

And here's an example:

```typescript
// oclif-logger.ts
import { format } from "node:util";
import { Interfaces } from "@oclif/core";
import { Logger } from "./my-cli-logger";

export const customLogger = (namespace: string): Interfaces.Logger => {
  const myLogger = new Logger(namespace);
  return {
    child: (ns: string, delimiter?: string) => customLogger(`${namespace}${delimiter ?? ":"}${ns}`),
    debug: (formatter: unknown, ...args: unknown[]) => myLogger.debug(format(formatter, ...args)),
    error: (formatter: unknown, ...args: unknown[]) => myLogger.error(format(formatter, ...args)),
    info: (formatter: unknown, ...args: unknown[]) => myLogger.info(format(formatter, ...args)),
    trace: (formatter: unknown, ...args: unknown[]) => myLogger.trace(format(formatter, ...args)),
    warn: (formatter: unknown, ...args: unknown[]) => myLogger.warn(format(formatter, ...args)),
    namespace,
  };
};

export const logger = customLogger("my-cli");
```

You now need to provide this logger to oclif so that it can use it:

```javascript
// bin/run.js
#!/usr/bin/env node

async function main() {
  const {execute} = await import('@oclif/core');
  const { logger } = await import('../dist/oclif-logger.js');
  await oclif.execute({
    dir: import.meta.url,
    loadOptions: {
      root: import.meta.dirname,
      logger,
    },
  });
}

await main();
```

You can also provide the logger to `Config`, in the event that you instantiate `Config` before calling `run` or `execute`

```javascript
import { Config, run } from "@oclif/core";
const config = await config.load({
  logger,
});

await run(process.argv.slice(2), config);
```

---

## Debugging

Use the `debug` package for debugging. The CLI uses this module for all of its debugging. If you set the environment variable `DEBUG=*` it will print all the debug output to the screen.

Depending on your shell you may need to escape this with `DEBUG=\*`. On Windows you can't set environment variables in line, so you'll need to run `set DEBUG=*` before running the command.

---

## Performance

oclif supports performance tracking out of the box, both for oclif itself and your custom code. You can enable it in one of two ways depending on how you've implemented your bin scripts.

### How to Enable

If you're using the bin scripts that come from the generator, you can simply set `performanceEnabled` on the `settings` module:

```typescript
#!/usr/bin/env node

import { execute, settings } from "@oclif/core";
settings.performanceEnabled = true;
await execute({ dir: import.meta.url });
```

You can also enable it on the `Config` class directly if that works better for your CLI:

```typescript
import {Config, run} from '@oclif/core'
import {fileUrlToPath} from 'node:url'

const config = await Config.load({
  root: resolve(fileURLToPath(import.meta.url), '..');,
  enablePerf: true
})

await run(config)
```

### Accessing oclif-specific performance metrics

Once performance is enabled, you can see them in the debug output under the `oclif:perf` scope.

```
❯ DEBUG=oclif:perf sf version
@salesforce/cli/2.35.6 darwin-arm64 node-v20.11.0
  oclif:perf Process Uptime: 747.6823ms +0ms
  oclif:perf Oclif Time: 302.1286ms +0ms
  oclif:perf Init Time: 37.7735ms +0ms
  oclif:perf Config Load Time: 294.5321ms +0ms
  oclif:perf   • Root Plugin Load Time: 11.2781ms +0ms
  oclif:perf   • Plugins Load Time: 274.6006ms +0ms
  oclif:perf   • Commands Load Time: 6.7736ms +0ms
  oclif:perf Core Plugin Load Time: 20.9403ms +0ms
  oclif:perf User Plugin Load Time: 0.0000ms +0ms
  oclif:perf Linked Plugin Load Time: 2.3124ms +0ms
  oclif:perf Plugin Load Times: +0ms
  oclif:perf   oclif-hello-world: 239.1951ms (no manifest!) +0ms
  oclif:perf   @oclif/plugin-update: 18.8549ms +0ms
  oclif:perf   @oclif/plugin-autocomplete: 17.5277ms +0ms
  oclif:perf   @oclif/plugin-commands: 16.4917ms +0ms
  oclif:perf   @oclif/plugin-not-found: 16.3310ms +0ms
  oclif:perf   @oclif/plugin-search: 15.8846ms +0ms
  oclif:perf   @oclif/plugin-version: 14.8063ms +0ms
  oclif:perf   @salesforce/plugin-org: 14.5657ms +0ms
  oclif:perf   @salesforce/plugin-data: 14.3991ms +0ms
  oclif:perf   @oclif/plugin-warn-if-update-available: 14.3733ms +0ms
  oclif:perf   @oclif/plugin-which: 14.1629ms +0ms
  oclif:perf   @salesforce/plugin-apex: 13.9885ms +0ms
  oclif:perf   @salesforce/plugin-auth: 13.6895ms +0ms
  oclif:perf   @salesforce/plugin-deploy-retrieve: 13.6353ms +0ms
  oclif:perf   @salesforce/plugin-limits: 13.1123ms +0ms
  oclif:perf   @salesforce/plugin-packaging: 12.9777ms +0ms
  oclif:perf   @salesforce/plugin-info: 12.7787ms +0ms
  oclif:perf   @salesforce/plugin-marketplace: 12.1542ms +0ms
  oclif:perf   @salesforce/plugin-source: 11.9480ms +0ms
  oclif:perf   @salesforce/plugin-schema: 11.7775ms +0ms
  oclif:perf   @salesforce/plugin-settings: 11.4785ms +0ms
  oclif:perf   @salesforce/plugin-templates: 11.4225ms +0ms
  oclif:perf   @salesforce/plugin-sobject: 11.3670ms +0ms
  oclif:perf   root: 11.2781ms +0ms
  oclif:perf   @salesforce/plugin-user: 10.8521ms +0ms
  oclif:perf   @salesforce/plugin-telemetry: 10.5724ms +1ms
  oclif:perf   @salesforce/plugin-trust: 10.4463ms +0ms
  oclif:perf   @oclif/plugin-plugins: 2.0135ms +0ms
  oclif:perf   @oclif/plugin-help: 1.9039ms +0ms
  oclif:perf Hook Run Times: +0ms
  oclif:perf   init: +0ms
  oclif:perf     total: 37.4624ms +0ms
  oclif:perf     oclif-hello-world(./dist/hooks/init/init): 7.9818ms +0ms
  oclif:perf     @oclif/plugin-warn-if-update-available(./lib/hooks/init/check-update): 37.1145ms +0ms
  oclif:perf     @salesforce/plugin-settings(./lib/hooks/init/load_config_meta): 29.3073ms +0ms
  oclif:perf     @oclif/plugin-update(./dist/hooks/init.js): 33.1767ms +0ms
  oclif:perf   prerun: +0ms
  oclif:perf     total: 260.5702ms +0ms
  oclif:perf     @salesforce/cli(./dist/hooks/prerun): 2.3582ms +0ms
  oclif:perf     @salesforce/plugin-telemetry(./lib/hooks/telemetryPrerun.js): 260.2634ms +0ms
  oclif:perf   preparse: +0ms
  oclif:perf     total: 0.5351ms +0ms
  oclif:perf     @salesforce/cli(/dist/hooks/preparse): 0.5045ms +0ms
  oclif:perf   postrun: +0ms
  oclif:perf     total: 0.3507ms +0ms
  oclif:perf Command Load Time: 0.7478ms +0ms
  oclif:perf Command Run Time: 264.2587ms +0ms
```

You can also access these metrics programmatically like so:

```typescript
const { Performance, flush, handle, run, settings } = await import("@oclif/core");
settings.performanceEnabled = true;
await run(process.argv.slice(2))
  .catch(async (error) => handle(error))
  .finally(async () => {
    console.log("Performance", Performance.oclifPerf);
    await flush();
  });
```

### Using `Performance` for your code

You can also use the `Performance` class to capture performance metrics on your own code base.

To capture performance metrics for a block of code, you need to create a new `marker` using `Performance.mark`. You then need to call the `.stop` method on the `marker` to finish timing that block of code.

Here's a brief example:

```typescript
import { Performance } from "@oclif/core";
// Create a new marker.
// First argument is the owner of the marker (This allows Performance to be able to distinguish the origin of each marker)
// Second argument is the name of the maker. Naming convention that oclif uses internally is <module>.<method>#scope. You are free, however, to name these however you like.
const marker = Performance.mark("my-plugin", "hello.run");

// do things that take a while.

// Add details to the marker that you might want to access later
marker?.addDetails({ from: flags.from, person: args.person });
// Stop the marker. This will capture the amount of time between the creation of the marker and the stopping of the marker.
marker?.stop();
```

And a more thorough example:

```typescript
// ./src/commands/hello/index.ts
import { Args, Command, Flags, Performance } from "@oclif/core";

export default class Hello extends Command {
  static args = {
    person: Args.string({ description: "Person to say hello to", required: true }),
  };

  static flags = {
    from: Flags.string({ char: "f", description: "Who is saying hello", required: true }),
  };

  async run(): Promise<void> {
    const { args, flags } = await this.parse(Hello);
    const marker = Performance.mark("my-plugin", "hello.run");
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
    marker?.addDetails({ from: flags.from, person: args.person });
    marker?.stop();
    this.log(`hello ${args.person} from ${flags.from}! (./src/commands/hello/index.ts)`);
  }
}
```

All the markers you create will be accessible on the static `results` property on `Performance`:

```typescript
// bin/run.js
const { Performance, flush, handle, run, settings } = await import("@oclif/core");
settings.performanceEnabled = true;
await run(process.argv.slice(2))
  .catch(async (error) => handle(error))
  .finally(async () => {
    console.log("Results", Performance.results);
    await flush();
  });
```

```
❯ bin/run.js hello reader --from oclif
hello reader from oclif! (./src/commands/hello/index.ts)
Results Map(1) {
  'my-plugin' => [
    {
      details: {
        from: oclif,
        person: reader
      },
      duration: 1003.4971249999999,
      method: 'run',
      module: 'hello',
      name: 'hello.run',
      scope: undefined
    }
  ]
}
```

---

## Plugins

Plugins are a great way to offer experimental functionality, allow users to extend your CLI, break up a CLI into modular components, or share functionality between CLIs.

Plugins can have commands or hooks just like a CLI. To add a plugin such as the not-found plugin, first add it to your CLI with `yarn add @oclif/plugin-not-found`, then add the following to your `package.json`:

```js
{
  "name": "mycli",
  "version": "0.0.0",
  // ...
  "dependencies": {
    "@oclif/core": "^3",
    "@oclif/plugin-help": "^6",
    "@oclif/plugin-not-found": "^3",
  }
  "oclif": {
    "plugins": [
      "@oclif/plugin-help",
      "@oclif/plugin-not-found"
    ]
  }
}
```

Plugins can also be specified using minimatch patterns:

```js
{
  "name": "mycli",
  "version": "0.0.0",
  // ...
  "dependencies": {
    "@oclif/core": "^3",
    "@oclif/plugin-help": "^6",
    "@oclif/plugin-not-found": "^3",
  }
  "oclif": {
    "plugins": [
      "@oclif/plugin-*",
    ]
  }
}
```

If you want users to be able to install their own plugins into your CLI, use the plugins plugin (`@oclif/plugin-plugins`).

### Useful Plugins

- `@oclif/plugin-not-found` - Display a friendly "did you mean" message if a command is not found.
- `@oclif/plugin-plugins` - Allow users to add plugins to extend your CLI.
- `@oclif/plugin-update` - Add autoupdate support to the CLI.
- `@oclif/plugin-help` - Help plugin for oclif.
- `@oclif/plugin-warn-if-update-available` - Show a warning message if user is running an out of date CLI.
- `@oclif/plugin-which` - Show which plugin a command comes from.
- `@oclif/plugin-commands` - Add a `commands` command to list all the commands.
- `@oclif/plugin-autocomplete` - Add bash/zsh autocomplete.
- `@oclif/plugin-search` - Add `search` command to your CLI.
- `@oclif/plugin-version` - Add `version` command to your CLI.

### Building your own plugin

Writing code for plugins is essentially the same as writing within a CLI. They can export 3 different types: commands, hooks, and other plugins.

Run `npx oclif generate mynewplugin` to create a plugin in a new directory. This will come with sample commands called `hello` and `hello world`.

---

## Just-in-Time Plugin Installation

Sometimes you might want to have a plugin that isn't bundled in your CLI but gets installed the first time it's executed by the user - we call this just-in-time plugin installation, or JIT for short. This can be useful if you need to reduce the package size of your CLI while still allowing users access to all the plugins.

To use this feature you need to:

1. Add `jitPlugins` to the `oclif` section of your package.json

```json
"oclif": {
  "jitPlugins": {
    "my-plugin": "^1.2.3",
    "another-plugin": "^1.2.3",
  }
}
```

2. Ensure that your build process includes generating a manifest using `oclif manifest`. The manifest will include the information about all the commands owned by JIT plugins which allows users to run `--help` on those commands without having them installed yet. **If the generated manifest doesn't get packed with your CLI, then the feature will not work.**

3. Implement the `jit_plugin_not_installed` hook.

oclif attempts to be UX-agnostic, meaning that it doesn't want to impose any particular user experience on you. Any time a user experience is required, [hooks](#hooks) are utilized so that you can design the exact user experience you want your users to have.

In the case of JIT plugin installation, there are many possible user experiences that you might want - maybe you want to prompt the user for confirmation first, or maybe you want to log a specific message, etc...

Here's an example of how you might implement the hook,

```typescript
import { Hook, Errors } from "@oclif/core";
import confirm from "@inquirer/confirm";

const hook: Hook.JitPluginNotInstalled = async function (opts) {
  try {
    const answer = await confirm({
      message: `${opts.command.pluginName} not installed. Would you like to install?`,
    });
    if (answer) {
      await opts.config.runCommand("plugins:install", [
        `${opts.command.pluginName}@${opts.pluginVersion}`,
      ]);
    }
  } catch (error) {
    throw new Errors.CLIError(
      `Could not install ${opts.command.pluginName}`,
      "JitPluginInstallError",
    );
  }
};

export default hook;
```

---

## Plugin Loading

There are a couple of important takeaways about how a plugin is loaded into the CLI:

### Plugin Resolution Order

Plugins are resolved in the following order:

1. User plugins (i.e. plugins installed by the users)
2. Dev plugins (i.e. plugins listed under `devPlugins`)
3. Core plugins (i.e. plugins listed under `plugins`)

### Manifests Improve Performance

When loading a plugin, oclif needs to require each command file in order to get the static properties of the command - the `description`, `examples`, `flags`, etc...

However, oclif can skip this step if the plugin has an `oclif.manifest.json` (generated by `oclif manifest`). The manifest caches all of these properties so that there's no need to require every single command on every command execution.

---

## Flexible Taxonomy

If you'd like for your customers to execute commands without adhering to the defined command taxonomy, you can enable `flexibleTaxonomy` and add a hook to the `oclif` section of your package.json:

```json
{
  "oclif": {
    "flexibleTaxonomy": true,
    "hooks": {
      "command_incomplete": "./dist/hooks/command_incomplete.js"
    }
  }
}
```

There are two main benefits to enabling flexible taxonomy:

1. It makes your CLI more user-friendly. For example, you might have a command, `my-cli foobars list`. If a user mistakenly enters `my-cli list foobars` then oclif will automatically know that it should execute `foobars list` instead of throwing an error.
2. It gives you the opportunity to prompt a user for the right command if they only provide part of a command. This makes individual commands more discoverable, especially if you have a large number of commands.

### Hook Implementation

When `flexibleTaxonomy` is enabled, oclif will run the `command_incomplete` hook anytime a user enters an incomplete command (e.g. the command is `one two three` but they only entered `two`). This hook gives you the opportunity to create an interactive user experience.

This example shows how you can use the inquirer package to prompt the user for which command they would like to run:

```typescript
import { Hook, toConfiguredId, toStandardizedId } from "@oclif/core";
import { select } from "@inquirer/prompts";

const hook: Hook.CommandIncomplete = async function ({ config, matches, argv }) {
  const command = await select({
    message: "Which of these commands would you like to run?",
    choices: matches.map((p) => toConfiguredId(p.id, config)),
  });

  if (argv.includes("--help") || argv.includes("-h")) {
    return config.runCommand("help", [toStandardizedId(command, config)]);
  }

  return config.runCommand(toStandardizedId(command, config), argv);
};

export default hook;
```

This is the prompt that the user would see:

```
$ my-cli list
? Which of these commands did you mean (Use arrow keys)
❯ foobars list
  config list
  env list
```

---

## ESM

Version 3.0.0 of `@oclif/core` officially supports ESM plugin development and CJS/ESM interoperability, meaning that you can have a root plugin written with CJS and your plugins written in ESM or vice versa.

### Interoperability Overview

Here's a high level overview of ESM/CJS interoperability:

**ESM Root plugin**

- ✅ Install CJS plugins
- ✅ Install ESM plugins
- ✅ Link CJS plugins
- ⚠️ Link ESM plugins
  - Auto-compilation will **not** work with linked ESM plugins that have `ts-node` as a dev dependency. Instead, oclif will use the plugin's compiled source - this means that you must compile the plugin yourself before executing any of the commands.
  - You can, however, replace `ts-node` with `tsx` in your dev dependencies if you'd like to have runtime auto-compilation for linked ESM plugins.

**CJS Root plugin**

- ✅ Install CJS plugins
- ✅ Install ESM plugins
- ✅ Link CJS plugins
- ⚠️ Link ESM plugins
  - Same caveats as above.

### Creating an ESM plugin

To generate a new ESM plugin, run the `oclif generate` command and select `ESM` when it prompts you to select a module type:

```
$ npx oclif generate my-esm-plugin
? Select a module type
  CommonJS
❯ ESM
```

### Migrating a CJS plugin to ESM

#### Update bin scripts

First you will need to update the bin scripts under the `bin` directory.

**bin/dev → bin/dev.js**

Rename `bin/dev` to `bin/dev.js` and replace the existing code with the following:

```js
#!/usr/bin/env -S node --loader ts-node/esm --no-warnings=ExperimentalWarning

import { execute } from "@oclif/core";

await execute({ development: true, dir: import.meta.url });
```

This leverages oclif's `execute` function which handles all the development setup for you. You no longer need to set the `NODE_ENV` env var or register the project with `ts-node`. You can still adjust oclif `settings` before executing the CLI. For example,

```js
#!/usr/bin/env -S node --loader ts-node/esm --no-warnings=ExperimentalWarning

import { execute, settings } from "@oclif/core";

settings.performanceEnabled = true;

await execute({ development: true, dir: import.meta.url });
```

**bin/run → bin/run.js**

Rename `bin/run` to `bin/run.js` and replace the existing code with the following:

```js
#!/usr/bin/env node

import { execute } from "@oclif/core";

await execute({ dir: import.meta.url });
```

#### Update tsconfig.json

After updating the bin scripts you now need to update the `tsconfig.json` to include the following options:

```json
{
  "compilerOptions": {
    "module": "ES2020",
    "moduleResolution": "node16"
  },
  "ts-node": {
    "esm": true
  }
}
```

#### Update package.json to "module" type

Add `"type": "module"` to your package.json so that your files will be loaded as ESM modules

#### Update references to bin scripts

You will need to update the references to your bin scripts to the bin scripts with the `.js` extension. In the `package.json` you will need to update the `bin` like so:

```json
  "bin": {
    "my-cli": "./bin/run"
  },
```

to

```json
  "bin": {
    "my-cli": "./bin/run.js"
  },
```

You may have references to the bin scripts in your `.vscode/launch.json` or in the `scripts` of your `package.json`. You'll need to update these as well.

#### Update mocharc settings

In order for your mocha tests to run, you'll need to make a couple of changes:

1. Add the following to the `.mocharc.json`

```json
{
  "node-option": ["loader=ts-node/esm"]
}
```

2. Update `test/helpers/init.js`

If your plugin was generated by `oclif generate` then you likely have a `test/helpers/init.js` file that needs to be updated. You can either update the file extension to `.cjs` or update the `require` at the top of the file to an `import`,

```js
import path from "node:path";
```

Alternatively, you can safely delete this file since it's no longer necessary.

---

## Running Commands Programmatically

If you need to run a command from another, or programmatically run a command in another codebase, there are a couple options.

First, it is generally a bad idea to run a command directly as the command exports a user interface, not a code interface. It's a design smell that should rarely (if ever) be used. Generally speaking, it's better to break up the code so that it can be called directly rather than as a command. This better method is shown first.

### Sharing code with modules

For example, suppose you have a `config list` command that outputs config vars of an app to the terminal.

**./src/commands/config/list.ts**

```typescript
export class ConfigList extends Command {
  static flags = {
    app: Flags.string({ required: true }),
  };

  async run() {
    const { flags } = await this.parse(ConfigList);
    const config = await api.get(`/apps/${flags.app}/config-vars`);
    for (let [key, value] of Object.entries(config)) {
      this.log(`${key}=${value}`);
    }
  }
}
```

Then suppose you have another command, `config update`, that updates the app's configuration and finally displays the new config vars to the terminal.

Since both `config list` and `config update` need to display the config vars in the exact same way, you should create a new module, function, or class that's responsible for creating the display.

For example:

**./src/commands/config/update.ts**

```typescript
import { displayConfigVars } from "../displayConfigVars";

export class ConfigUpdate extends Command {
  static flags = {
    app: Flags.string({ required: true }),
  };

  async run() {
    const { flags } = await this.parse(ConfigUpdate);
    await this.doUpdate(flags.app);
    await displayConfigVars(flags.app);
  }
}
```

**./src/displayConfigVars.ts**

```typescript
export async function displayConfigVars(app: string) {
  const config = await api.get(`/apps/${app}config-vars`);
  for (let [key, value] of Object.entries(config)) {
    this.log(`${key}=${value}`);
  }
}
```

This is the recommended way to share code. This can be extended further by putting shared code into its own npm package.

### Calling commands directly

Still, if you _really_ want to call a command directly, it's easy to do. You have a couple of options.

If you know that the command you want to run is installed in the CLI, you can use `this.config.runCommand`. For this, we could write our `config update` command like so:

**./src/commands/config/update.ts**

```typescript
export class ConfigUpdate extends Command {
  static flags = {
    app: Flags.string({ required: true }),
  };

  async run() {
    const { flags } = await this.parse(ConfigUpdate);
    await this.doUpdate(flags.app);
    await this.config.runCommand("config:list", ["--global"]);
  }
}
```

The second option is to import the command directly and execute it directly like so:

**./src/commands/config/update.ts**

```typescript
import { ConfigList } from "./config/list";

export class ConfigUpdate extends Command {
  static flags = {
    app: Flags.string({ required: true }),
  };

  async run() {
    const { flags } = await this.parse(ConfigUpdate);
    await this.doUpdate(flags.app);
    await ConfigList.run(["--global"]);
  }
}
```

This works because commands have a static `.run()` method on them that can be used to instantiate the command and run the instance `.run()` method. It takes in the argv as input to the command.

But, again, you are **strongly encouraged** to avoid these options. It's far better to extract any shared logic out of a `Command` class.

---

## Testing

Testing in oclif can be done with any testing framework. You can run commands with `MyCommand.run()` which returns a promise you can wait on.

There are common tasks however when writing CLI tools. For this, there is `@oclif/test`, which provides a conventional set of utilities useful for testing oclif CLIs.

Any CLI built with oclif will come preloaded with mocha (the preferred testing framework, but you're free to use whatever you prefer) and `@oclif/test` as well as an example test that should work out of the box with `npm test` or `yarn test`.

As an example, let's look at this `whoami` command which makes an API call to get the current logged in user. If the user is not logged in, it exits with status 100.

**src/commands/whoami.ts**

```js
import { Command } from "@oclif/core";

export class Whoami extends Command {
  async run() {
    try {
      let { body: account } = await this.api.get("/account");
      this.log(account.email);
    } catch (err) {
      if (err.statusCode === 401) {
        this.error("not logged in", { exit: 100 });
      }
      throw err;
    }
  }
}
```

Another common tool for testing oclif CLIs is nock. Install the `nock` package as a devDependency.

Here is the test code

**test/commands/whoami.test.ts**

```typescript
import { runCommand } from "@oclif/test";
import { expect } from "chai";
import nock from "nock";

describe("whoami", () => {
  it("shows user email when logged in", async () => {
    nock("https://api.example.com")
      .get("/account")
      // user is logged in, return their name
      .reply(200, { email: "jeff@example.com" });

    const { stdout } = await runCommand("whoami");
    expect(stdout).to.equal("jeff@example.com");
  });

  it("exits with status 100 when not logged in", async () => {
    nock("https://api.example.com")
      .get("/account")
      // HTTP 401 means the user is not logged in with valid credentials
      .reply(401);

    const { error } = await runCommand("whoami");
    expect(error?.oclif?.exit).to.equal(100);
  });
});
```

### Capturing `stdout` and `stderr` with Vitest

When using `@oclif/test` in combination with **Vitest**, be aware that Vitest intercepts `console.log`, `console.error`, and other console methods by default. This can interfere with `@oclif/test`'s ability to capture `stdout` and `stderr` when calling `runCommand()`.

To ensure that `stdout` and `stderr` are captured properly (e.g. when using `const { stdout, stderr } = await runCommand("config:dump");`), you **must** disable console interception in your Vitest configuration by adding the line `disableConsoleIntercept: true` to your `vitest.config.ts`.

Example `vitest.config.ts`:

```
ts
CopyEdit
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./src/vitest.setup.ts"],
    disableConsoleIntercept: true
  }
});

```

Why this matters: `@oclif/test` relies on native `stdout`/`stderr` streams to verify command-line output. If Vitest intercepts these streams, captured output will be incomplete or missing—leading to failed or misleading assertions.

### Code Coverage

Code coverage is provided automatically for JavaScript and TypeScript projects via nyc. Just run `yarn test` and it will show the code coverage.

---

## Pitfalls

A collection of gotchas gathered from across this document:

- **Unawaited promises time out.** oclif terminates the node process 10 seconds after `Command.run` resolves. If you execute a promise in `run` without awaiting it, the command will likely time out before it completes. All command logic should run synchronously or be awaited. See [Commands](#commands).
- **`console.log` is not suppressed by `--json`.** Log suppression with `enableJsonFlag` only works with the `Command` instance logging methods (`this.log`, `this.warn`, `this.error`). `console.log` output will corrupt JSON output. See [JSON Output](#json-output).
- **Throwing an `Error` in a hook will not exit the CLI.** Use `options.context.error()` or `options.context.exit()` instead. This is intentional, so that a single plugin's `init` hook can't make the whole CLI fail on every execution. See [Hooks](#hooks).
- **Multiple hooks run in parallel** — don't rely on ordering between hooks of the same event. This behavior may change in a future release. See [Hooks](#hooks).
- **The `preparse` hook can only be implemented by the root CLI**, not by plugins. See [Hooks](#hooks).
- **Variable-length args have strict requirements.** Set `static strict = false` on the command to accept a variable number of arguments. When using `multiple: true` on an arg, all args before and after it must be `required: true`. See [Command Arguments](#command-arguments).
- **Args are read from stdin by default.** Piped stdin input can populate args; set `ignoreStdin: true` on an argument to disable this. See [Command Arguments](#command-arguments).
- **Stacked base classes must spread `baseFlags`.** When stacking multiple layers of abstract `Command` classes, each layer must spread the parent's `baseFlags` or flags will be lost. See [Flag Inheritance](#flag-inheritance).
- **JIT plugins require a packed manifest.** If the `oclif.manifest.json` generated by `oclif manifest` doesn't get packed with your CLI, JIT plugin installation will not work at all. See [Just-in-Time Plugin Installation](#just-in-time-plugin-installation).
- **Dynamic commands are incompatible with the manifest.** Creating/modifying commands at runtime via the `explicit` strategy cannot be used with `oclif.manifest.json`, which has significant performance implications in production. See [Command Discovery Strategies](#command-discovery-strategies).
- **Missing manifests slow down startup.** Without an `oclif.manifest.json`, oclif must require every command file on every execution to read static properties. Generate a manifest with `oclif manifest` as part of your build. See [Plugin Loading](#plugin-loading).
- **Bundling is not supported.** If you use a bundler like esbuild anyway, you must keep a `package.json` in the root directory and a `bin/run`/`bin/run.js` script — you cannot bundle the entire CLI into a single file. See [Command Discovery Strategies](#command-discovery-strategies).
- **Linked ESM plugins don't auto-compile with `ts-node`.** oclif will use the plugin's compiled source, so you must compile it yourself — or replace `ts-node` with `tsx` in dev dependencies to restore runtime auto-compilation. See [ESM](#esm).
- **Vitest breaks output capture.** Vitest intercepts console methods by default, which breaks `@oclif/test`'s `runCommand()` output capture. Set `disableConsoleIntercept: true` in `vitest.config.ts`. See [Testing](#testing).
- **Don't run commands as a code interface.** Calling a command from another command (via `runCommand` or the static `.run()`) is a design smell; extract shared logic into modules instead. See [Running Commands Programmatically](#running-commands-programmatically).
- **Theme files must be listed in `files`.** If your `theme.json` isn't in the package.json `files` array, it won't be packed when publishing. See [Themes](#themes).
- **Errors from `this.error` / `CLIError` hide tracebacks by default.** Tracebacks are only shown when debugging is enabled with `DEBUG=*`. See [Commands](#commands).

## Tips

- **Use `bin/dev.js` during development** — it auto-transpiles TypeScript at runtime and produces more verbose warnings and errors. Use `bin/run.js` for production. See [Project Anatomy](#project-anatomy).
- **Prefer `this.log` over `console.log`** — it's non-blocking and is automatically suppressed with `--json`. See [Commands](#commands).
- **Keep topics shallow.** For UX reasons, going more than 1 or 2 levels of subtopics deep is discouraged even for the largest CLIs. See [Topics](#topics).
- **Use `helpGroup: 'GLOBAL'`** on base/shared flags so they appear in their own section of help output. See [Flag Inheritance](#flag-inheritance).
- **Use `deprecateAliases: true`** to warn users toward the "real" command or flag name while keeping backward compatibility. See [Aliases](#aliases).
- **Use `Flags.custom<T>()`** to define typed, reusable flags shared across commands (e.g. an ID-validating flag, a duration flag). See [Command Flags](#command-flags).
- **Use `env` on flags** to let users set values via environment variables. See [Command Flags](#command-flags).
- **Use templates in help examples** — `<%= config.bin %>` resolves to the executable name and `<%= command.id %>` to the command name, so examples stay correct if the bin is renamed. See [Commands](#commands).
- **Respect platform conventions for user files** — use `this.config.configDir`, `cacheDir`, and `dataDir` rather than hardcoding paths; users can override them via `<CLI>_CONFIG_HOME`-style or `XDG_*` env vars. See [The Config Object](#the-config-object).
- **`DEBUG=oclif*`** shows oclif's internal debug logs; **`DEBUG=oclif:perf`** (with performance enabled) shows startup and hook timing breakdowns. See [Debugging](#debugging) and [Performance](#performance).
- **Put a shared base class in its own npm package** when a large CLI spans multiple plugins. See [Custom Base Class](#custom-base-class).
- **Users can disable themes** with the `<CLI>_DISABLE_THEME` environment variable, and override shipped themes with their own `theme.json` in the config directory. See [Themes](#themes).
- **`additionalHelpFlags` / `additionalVersionFlags`** let you trigger help/version output with extra flags beyond `--help`/`--version`. See [Configuring Your CLI](#configuring-your-cli).
- **Use `state`** in the oclif config to mark your CLI or plugin as `beta` in help output. See [Configuring Your CLI](#configuring-your-cli).

## Cookbook

An index of the recipes contained in this document:

| Recipe | Where |
| --- | --- |
| Scaffold a new CLI, command, or hook | [Getting Started](#getting-started), [Generator Commands](#generator-commands) |
| Accept variable-length arguments | [Command Arguments](#command-arguments) |
| Pipe arguments via stdin | [Command Arguments](#command-arguments) |
| Define a reusable typed custom flag | [Command Flags](#command-flags) — Custom Flags |
| Express complex flag relationships (`dependsOn`, `exclusive`, `relationships`) | [Command Flags](#command-flags) |
| Declare command-level flag constraints with a fluent API | [Command Flag Constraints](#command-flag-constraints) |
| Nest commands under topics via directories | [Topics](#topics) |
| Use spaces instead of colons between topics | [Topics](#topics) — Topic Separators |
| Alias commands, flags, and the bin itself | [Aliases](#aliases) |
| Make a single-command CLI like `ls` or `cat` | [Command Discovery Strategies](#command-discovery-strategies) — `single` Strategy |
| Register commands explicitly / create commands at runtime | [Command Discovery Strategies](#command-discovery-strategies) — `explicit` Strategy, Dynamic Commands |
| Read a per-user `config.json` from the config directory | [The Config Object](#the-config-object) — Custom User Configuration |
| Share flags, `--json`, and error handling across all commands | [Custom Base Class](#custom-base-class), [Flag Inheritance](#flag-inheritance) |
| Run code on CLI startup, before/after commands | [Hooks](#hooks) — Lifecycle Events |
| Fire and handle your own custom events (e.g. analytics) | [Hooks](#hooks) — Custom Events |
| Add machine-readable `--json` output to a command | [JSON Output](#json-output) |
| Customize error output and exit behavior | [Error Handling](#error-handling) |
| Customize help output (custom help class) | [Custom Help Classes](#custom-help-classes) |
| Ship a color theme and let users override it | [Themes](#themes) |
| Colorize your own log lines using the theme | [Themes](#themes) — Extending Themes |
| Route oclif's internal logs to your own logger | [Logging](#logging) |
| Measure your command's performance with markers | [Performance](#performance) |
| Split functionality into plugins / let users install plugins | [Plugins](#plugins) |
| Install plugins on first use to shrink package size | [Just-in-Time Plugin Installation](#just-in-time-plugin-installation) |
| Let users run commands in any word order and prompt on partial commands | [Flexible Taxonomy](#flexible-taxonomy) |
| Migrate a CJS plugin to ESM | [ESM](#esm) |
| Run one command from another (and why not to) | [Running Commands Programmatically](#running-commands-programmatically) |
| Test commands with mocked HTTP and captured output | [Testing](#testing) |
