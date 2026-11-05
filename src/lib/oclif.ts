/**
 * @file Wrapper for oclif framework.
 *
 *   Some highlights:
 *
 *   - Fixed boolean flag.
 *   - Count flag (like -vvv for verbosity).
 *   - Automatic case conversion, e.g. `myFlag` <=> `--my-flag`
 *   - Support bundling into single executable file.
 *   - "Rest" arg for writing wrapper command.
 *   - Make some flag/arg properties on by default: {@link Arg.ignoreStdin} and
 *       {@link OptionFlag.multipleNonGreedy}
 *
 *   To work properly, you ust export {@link allOclifCommands} and {@link OclifHelp } in main file,
 *   e.g.:
 *
 *   ```ts
 *   export { allOclifCommands, OclifHelp } from "@sergei-dyshel/node/oclif";
 *   ```
 */

import {
  Args,
  Command,
  CommandHelp,
  Config,
  execute,
  Help,
  type Interfaces,
  Flags as OclifFlags,
} from "@oclif/core";
import { CLIError, ExitError } from "@oclif/core/errors";
import type { Hook, Hooks } from "@oclif/core/hooks";
import type {
  Arg,
  BooleanFlag,
  CommandError,
  Flag,
  FlagInput,
  InferredArgs,
  OclifConfiguration,
  OptionFlag,
  PJSON,
} from "@oclif/core/interfaces";
import * as PluginAutoComplete from "@sergei-dyshel/oclif-plugin-autocomplete-cjs";
import { normalizeArray, sortInKeyOrder } from "@sergei-dyshel/typescript/array";
import { assert, assertNotNull } from "@sergei-dyshel/typescript/error";
import { DefaultMap } from "@sergei-dyshel/typescript/map";
import { mapEntries, mapKeys, objectEntries } from "@sergei-dyshel/typescript/object";
import { camelCase, kebabCase } from "@sergei-dyshel/typescript/string";
import { type Arrayable, canBeUndefined, extendsType } from "@sergei-dyshel/typescript/types";
import {
  logError,
  LogHandler,
  type LogHandlerOptions,
  LogLevel,
  LogLevels,
  registerLogHandlers,
} from "./logging";
import { basename } from "./path";

export { Args, CLIError, Command, Config, type InferredArgs };
export type { CommandError, Hook };

export class OclifError extends CLIError {}

export class OclifRestArgsRequired extends OclifError {
  constructor(argName: string) {
    super(`At least one argument is required for ${argName}`);
  }
}

const COMMAND_NAME = Symbol("qcfg-js-node/oclif/command-name");

type CommandClass = typeof Command;
type DecoratedCommandClass = CommandClass & { [COMMAND_NAME]?: string };

export namespace Flags {
  // Re-export oclif's Flags
  export const custom = OclifFlags.custom;
  export const string = OclifFlags.string;
  export const option = OclifFlags.option;
  export const file = OclifFlags.file;
  export const integer = OclifFlags.integer;
  export const directory = OclifFlags.directory;

  type BooleanOpts = Partial<BooleanFlag<boolean>>;

  /**
   * A better version of {@link OclifFlags.boolean} that upon parsing will be inferred as `boolean`
   * or `boolean | undefined` (depending on presense of default value).
   *
   * {@link OclifFlags.boolean} will be inferred as `any`.
   *
   * For flags that are true by default, toggle `allowNo` automatically.
   */
  export function boolean(options: BooleanOpts & { default: boolean }): BooleanFlag<boolean>;
  export function boolean(options?: BooleanOpts): BooleanFlag<boolean | undefined>;
  export function boolean(options?: BooleanOpts) {
    const newOpts = { ...options };
    if (newOpts.default === true) {
      // REFACTOR: remove allowNo from all places where possible
      newOpts.allowNo = true;
    }
    return OclifFlags.boolean(newOpts);
  }

  /**
   * Counts number of times flag was used.
   *
   * Used for e.g. verbosity, like `-vvv`.
   *
   * NOTE: Due to hacky nature of implmentation, when verbose flags are not given at all, will have
   * `undefined` value instead of zero.
   */
  export function count(
    options?: Partial<Omit<BooleanFlag<number>, "allowNo" | "default" | "parse">>,
  ) {
    return OclifFlags.boolean<number | undefined>({
      ...options,
      parse: (input, context, opts) => {
        assert(input);
        assert(!opts.allowNo);
        let count = 0;
        for (const arg of context.argv) {
          if (arg === "--") break;
          if (arg === "--" + opts.name) count++;
          if (opts.char) {
            const match = new RegExp(`^-(${opts.char}+)`).exec(arg);
            if (match) count += match[1].length;
          }
        }
        return Promise.resolve(count);
      },
    });
  }

  //
  // Common flags used in many CLI tools. Some of flag fields are pre-filled (but overridable).
  //

  export function force(options: BooleanOpts) {
    return flagsInput({ force: boolean({ char: "f", ...options }) });
  }

  export function verbose(options?: BooleanOpts) {
    return flagsInput({
      /** NOTE: will be undefined if no flags given */
      verbose: count({
        char: "v",
        summary: "Verbosity level. Can be used multiple times.",
        ...options,
      }),
    });
  }

  export function yes(options?: BooleanOpts) {
    return flagsInput({
      yes: boolean({ char: "y", summary: "Assume yes for all confirmations", ...options }),
    });
  }

  export function chdir(options?: { summary?: string; description?: string }) {
    return flagsInput({
      chdir: string({
        char: "C",
        helpValue: "<directory>",
        summary: "Change directory before running",
        ...options,
      }),
    });
  }
}

/** Automatically sets `exclusive` for all other flags */
export function mutuallyExclusive<F extends FlagsInput>(flags: F): F {
  for (const [name, flag] of objectEntries(flags)) {
    flag.exclusive = Object.keys(flags).filter((key) => key !== name);
  }
  return flags;
}

/** Group flags inside into separate section in help */
export function helpGroup<F extends FlagsInput>(name: string, flags: F): F {
  for (const flag of Object.values(flags)) {
    flag.helpGroup = name;
  }
  return flags;
}

/** Sets `exactlyOne` on all flags */
export function exactlyOne<F extends FlagsInput>(flags: F): F {
  const allFlags = Object.keys(flags);
  for (const flag of Object.values(flags)) {
    flag.exactlyOne = allFlags;
  }
  return flags;
}

/**
 * Provides basic machinery for writing Oclif commands. You should always subclass this class (or
 * {@link BaseCommandWithVerbosity}) and not {@link Command} directly.
 *
 * Should be used as follows:
 *
 * ```ts
 * class MyCommand extends BaseCommand {
 *   declare protected flags: CommandFlags<typeof MyCommand>;
 *   declare protected args: CommandArgs<typeof MyCommand>;
 *
 *   override async run() {}
 * }
 * ```
 */
export abstract class BaseCommand extends Command {
  static override baseFlags = {} as const;

  protected args!: CommandArgs<typeof BaseCommand>;
  protected flags!: CommandFlags<typeof BaseCommand>;

  // REFACTOR: make this protected (it's protected in superclass)
  public override async init(): Promise<void> {
    await super.init();

    const restArg = canBeUndefined(this.ctor.args[REST_ARG_NAME]);
    if (restArg) {
      assert(this.ctor.strict, "Can not use `strict = false` with 'rest' args");
      assert(
        Object.keys(this.ctor.args).at(-1) === REST_ARG_NAME,
        "Rest arg must be defined last in args",
      );
      // `parse()` will reset `argv` to passed value
      const savedArgv = this.argv;
      let n = 0;

      // at each iteration we take first `n` arguments and try to parse them according to spec
      for (;;) {
        if (n > savedArgv.length) {
          // in previous iteration we just matched all non-rest args
          this.argv = [];
          break;
        }
        const argv = savedArgv.slice(0, n);
        try {
          await this.parseWithCase(true /* strict */, argv);
        } catch (err) {
          if (!(err instanceof CLIError)) throw err;
          // we tried parsing all args (or args up to `--` marker) but still get parsing error
          if (n === savedArgv.length || (n < savedArgv.length && savedArgv[n] === "--")) {
            if (err.constructor.name === "RequiredArgsError" && err.message.includes(REST_ARG_NAME))
              throw new OclifRestArgsRequired(restArg.name);
            throw err;
          }
          // at this stage Oclif error means some flag value or required flag is missing, so
          // try grabbing more tokens from argv
          n++;
          continue;
        }
        // if "rest" arg filled by parsing, we reached first argument which is part of rest args
        if (this.args[REST_ARG_NAME]) {
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete this.args[REST_ARG_NAME];
          this.argv = savedArgv.splice(n - 1);
          break;
        }
        if (n === savedArgv.length && restArg.required)
          throw new OclifRestArgsRequired(restArg.name);
        if (savedArgv[n] === "--") {
          this.argv = savedArgv.splice(n + 1);
          break;
        }
        n++;
      }
      return;
    }

    await this.parseWithCase(this.ctor.strict);
  }

  private async parseWithCase(strict: boolean, fullArgv?: string[]) {
    const toKebabCase = (key: string) => kebabCase(key);
    const toCamelCase = (key: string) => camelCase(key);

    const convertFlagEntry = (name: string, flag: Flag<any>) => {
      const optFlag = flag as OptionFlag<any>;
      return [
        toKebabCase(name),
        // if `multiple` is defined, we have OptionFlag so we turn on
        // multipleNonGreedy automatically
        { ...flag, multipleNonGreedy: optFlag.multipleNonGreedy ?? optFlag.multiple },
      ] as const;
    };

    const kebabFlags = mapEntries(canBeUndefined(this.ctor.flags) ?? {}, convertFlagEntry);
    const kebabBaseFlags = mapEntries(
      canBeUndefined((super.ctor as typeof BaseCommand).baseFlags) ?? {},
      convertFlagEntry,
    );
    const kebabArgs = mapEntries(
      canBeUndefined(this.ctor.args) ?? {},
      (name, arg: Arg<any>) =>
        [
          name === REST_ARG_NAME ? name : toKebabCase(name),
          { ...arg, ignoreStdin: arg.ignoreStdin ?? true },
        ] as const,
    );
    const { args, flags, argv } = await this.parse(
      {
        flags: kebabFlags,
        baseFlags: kebabBaseFlags,
        enableJsonFlag: this.ctor.enableJsonFlag,
        args: kebabArgs,
        strict,
      },
      fullArgv,
    );
    this.flags = mapKeys(flags, toCamelCase);
    this.args = mapKeys(args, (arg) => (arg === REST_ARG_NAME ? arg : toCamelCase(arg)));
    this.argv = argv as string[];
  }
}

/**
 * Helpers ensuring proper input type for {@link Command.flags} / {@link Command.args} (and
 * `baseFlags`) definitions so that {@link CommandFlags} / {@link CommandArgs} inference works.
 */
export const flagsInput = extendsType<FlagsInput>();
export const argsInput = extendsType<ArgsInput>();

const REST_ARG_NAME = "__REST_ARG__";

/**
 * Special marker argument definition which indicates that args/flags parsing must stop at first
 * unknown argument or `--` and the rest of arguments will be stored in {@link Command.argv}.
 *
 * Must be used in the end of argument list, e.g.:
 *
 *     static override args = argsInput({
 *        someArg: Args.string(),
 *        ...restArgs({ name: "REST" })
 *     })
 */
export function restArgs(options?: {
  name?: string;
  description?: string;
  /** At least one argument is required */
  required?: boolean;
}) {
  return argsInput({
    [REST_ARG_NAME]: Args.string({
      name: options?.name ?? "ARGS",
      ...options,
    }),
  });
}

/**
 * Base command with `--verbose`/`-v` flag wired to logging configuration.
 *
 * Preferred base class for CLI commands in this monorepo. Adds a repeatable verbosity flag,
 * configures log handlers accordingly during init, and formats uncaught errors verbosity-aware in
 * its `catch` method.
 */
export abstract class BaseCommandWithVerbosity extends BaseCommand {
  static override baseFlags = {
    ...super.baseFlags,
    ...Flags.verbose(),
  } as const;

  declare protected flags: CommandFlags<typeof BaseCommandWithVerbosity>;

  /** Log level when no verbose flags given. */
  protected verboseBaseLogLevel = LogLevel.WARN;

  /** Use to override logging configuration in subclasses */
  protected logHandlerOptions: Omit<LogHandlerOptions, "level"> | undefined = {};

  protected configureLogging() {
    registerLogHandlers(
      new LogHandler({
        ...this.logHandlerOptions,
        level: LogLevels.addVerbosity(this.verboseBaseLogLevel, this.verbose),
      }),
    );
  }
  /** Must call parent method when overriding */
  public override async init() {
    await super.init();
    this.configureLogging();
  }

  protected get verbose() {
    return this.flags.verbose ?? 0;
  }

  protected override catch(err: CommandError) {
    if (err instanceof ExitError) {
      process.exitCode = err.oclif.exit;
      return Promise.resolve();
    }

    // If error happened before all arguments are parsed (e.g. wrong flags)
    // we can not use super.catch because oclif's handle function will
    // print help using default Help which doesn't include our hacks for dash/underscore replacement.

    // Show verbose error only DEBUG loglevel
    // this.flags may be not populated yet
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const hideVerbose = (this.flags ? this.verbose : 0) < 2;
    // TODO: handle NonCriticalError, which is logged like any other error: at ERROR, exit code 1
    logError(err, {
      hideName: hideVerbose,
      hideStack: hideVerbose,
      showData: !hideVerbose,
    });
    // a CLIError, such as a parse error, keeps its exit code in `oclif.exit`, not in `exitCode`
    process.exitCode = (err instanceof CLIError ? err.oclif.exit : err.exitCode) ?? 1;
    return Promise.resolve();
  }
}

/** Fixed version of {@link Interfaces.InferredFlags} */
export type InferredFlags<T> =
  T extends FlagInput<infer F>
    ? F & {
        json?: boolean | undefined;
      }
    : unknown;

/**
 * Inferred type of command's parsed flags (both own and inherited base flags).
 *
 * Use for `declare protected flags: CommandFlags<typeof MyCommand>` in command classes or when
 * assigning parsed flags to a variable.
 */
export type CommandFlags<T extends CommandClass> = InferredFlags<T["baseFlags"] & T["flags"]>;

/**
 * Inferred type of command's parsed args.
 *
 * Use for `declare protected args: CommandArgs<typeof MyCommand>` in command classes or when
 * assigning parsed args to a variable.
 */
export type CommandArgs<T extends CommandClass> = InferredArgs<T["args"]>;

type FlagsInput = CommandClass["flags"];
type ArgsInput = CommandClass["args"];

/**
 * Wrapper of {@link execute}. Feeds proper package.json mock so that bundled executable can run on
 * its own.
 */
export function runCli(
  filename: string,
  dirname: string,
  options?: {
    /** Default command to run when no arguments are given */
    defaultCommand?: string | CommandClass;
    /** Description help for CLI */
    description?: string;
    topics?: OclifConfiguration["topics"];
    /**
     * Set development mode of Oclif.
     *
     * Particularly enables printing stacktraces when parsing errors occur.
     */
    development?: boolean;
  },
) {
  for (const autocompCmd of Object.values(PluginAutoComplete.commands)) {
    autocompCmd.hidden = true;
  }

  const binName =
    filename.startsWith("index.") || filename.startsWith("main.")
      ? basename(dirname)
      : basename(filename);

  const hooks: PJSON["oclif"]["hooks"] = Object.fromEntries(
    [...allHooks.entries()].map(([type, names]) => [
      type,
      names.map((name) => ({
        target: filename,
        identifier: name,
      })),
    ]),
  );

  let description = options?.description ?? "";

  if (options?.defaultCommand) {
    const defaultCommand =
      typeof options.defaultCommand === "string"
        ? options.defaultCommand
        : commandNames(options.defaultCommand)[0];
    assert(
      defaultCommand in allOclifCommands,
      `Command ${defaultCommand} not found in list or registered commands`,
    );
    description += `\n\nIf not command or arguments given, will run "${defaultCommand}" command.`;
    if (process.argv.length === 2) process.argv.push(defaultCommand);
  }

  return execute({
    dir: dirname,
    development: options?.development,
    loadOptions: {
      root: dirname,
      pjson: {
        name: binName,
        version: "1.0",
        oclif: {
          bin: binName,
          description,
          topics: options?.topics,
          commands: {
            strategy: "explicit",
            target: filename,
            identifier: OCLIF_COMMANDS_SYMBOL_NAME,
          },
          topicSeparator: " ",
          helpClass: {
            target: filename,
            identifier: OclifHelp.name,
          },
          helpOptions: {
            flagSortOrder: "none",
            /**
             * Oclif help formatter supports undefined and uses terminal width, but typing for some
             * reason doesn't allow undefined
             */
            maxWidth: undefined as unknown as number,
            hideAliasesFromRoot: true,
          },
          hooks,
        },
      },
    },
  });
}

/**
 * Registry of all commands declared with the {@link command} decorator.
 *
 * Must be re-exported from the CLI entry file (`export { allOclifCommands, OclifHelp };`) — oclif's
 * explicit command-discovery strategy resolves commands through this export at runtime.
 */
export const allOclifCommands: Record<string, CommandClass> = {
  ...PluginAutoComplete.commands,
};

export const OCLIF_COMMANDS_SYMBOL_NAME = Object.keys({ allOclifCommands })[0];

/**
 * Class decorator registering an Oclif command under the given name.
 *
 * Pass an array for a multi-component (topic-nested) name, e.g. `@command(["remote", "add"])`
 * renders as `mycli remote add`. Use `options.parent` to nest under another command class.
 */
export function command(
  name: Arrayable<string>,
  options?: {
    /** Parent command class to nest this command under */
    parent?: CommandClass;
  },
) {
  // BUG: multi-component name doesn't work with aliases
  const joinedName = normalizeArray(name).join(":");

  return (constructor: DecoratedCommandClass) => {
    // if child class doesn't have aliases it will inherit parent's
    // which we don't want
    if (options?.parent?.aliases === constructor.aliases) {
      constructor.aliases = []; // prevent duplicate aliases
    }

    const names: string[] = [];
    if (options?.parent) {
      for (const parentName of commandNames(options.parent))
        for (const name of [joinedName, ...constructor.aliases])
          names.push(parentName + ":" + name);
    } else {
      names.push(joinedName, ...constructor.aliases);
    }

    const mainName = names[0];
    constructor[COMMAND_NAME] = mainName;

    constructor.aliases = names.splice(1);

    allOclifCommands[mainName] = constructor;
  };
}

const allHooks = new DefaultMap<string | number, string[]>(() => []);

/**
 * Register Oclif hook (see https://oclif.io/docs/hooks/).
 *
 * Each hook must be defined as export (or reexported in main file) function with unique name and
 * then registered. Example:
 *
 * ```ts
 * export const INIT_HOOK: Hook<"init"> = () => {
 * ...
 * };
 *
 * addHook("init", INIT_HOOK);
 * ```
 */
export function addHook<T extends keyof Hooks>(type: T, hook: Hook<T>) {
  const name = hook.name;
  allHooks.get(type).push(name);
}

class MyCommandHelp extends CommandHelp {
  /**
   * Get "real" command as defined in source
   *
   * {@link CommandHelp.command} is sanitized version where many flags/args properties are not
   * preserved
   */
  private getCommand() {
    const cmd = Object.values(allOclifCommands).find((command) => command.id === this.command.id);
    assertNotNull(cmd, `Could not find command with id ${this.command.id}`);
    return cmd;
  }

  /**
   * Generate usage part for args
   *
   * Copied from Oclif's DocOpts.to_string()
   */
  private argsUsage(args: Record<string, Command.Arg.Cached>) {
    const lastArg = Object.values(args).at(-1);
    if (!lastArg) {
      // no args
      return "";
    }

    const strs: string[] = [];
    for (const [name, arg] of objectEntries(args)) {
      let str = name === REST_ARG_NAME ? this.getCommand().args[REST_ARG_NAME].name : name;
      str = str.toUpperCase();
      // DEP: oclif's cached command can lose a `strict` inherited from a base class (see
      // `mergePrototype` in @oclif/core's cache-command.js), so only an explicit `false` counts
      if (name === REST_ARG_NAME || (arg === lastArg && this.command.strict === false)) {
        str += "...";
      }
      if (name === REST_ARG_NAME) str = " [--] " + str;
      if (!arg.required) str = `[${str}]`;
      strs.push(str);
    }
    return strs.join(" ");
  }

  protected override defaultUsage() {
    // Oclif generates usage as "<args> <flags>" which is especially misleading when rest arg
    // is used. Therefore we generate usage string without args and then separately generate args
    // part and append.
    const savedArgs = this.command.args;
    this.command.args = {};
    const usage = super.defaultUsage() + " " + this.argsUsage(savedArgs);
    this.command.args = savedArgs;
    return usage;
  }

  protected override args(args: Command.Arg.Any[]) {
    // Replace rest arg mangled name with readable name
    return super.args(
      args.map((arg) => {
        if (arg.name === REST_ARG_NAME) {
          const fullArg = this.getCommand().args[REST_ARG_NAME];
          return { ...arg, name: fullArg.name };
        }
        return arg;
      }),
    );
  }
}

/** Must export this class in main file */
export class OclifHelp extends Help {
  constructor(config: Interfaces.Config) {
    /**
     * For some reason oclif doesn't populate help options automatically, need to pass them manually
     * as second argument
     */
    super(config, config.pjson.oclif.helpOptions);
  }

  protected override getCommandHelpClass(command: Command.Loadable): CommandHelp {
    return new MyCommandHelp(
      { ...command, flags: mapKeys(command.flags, (key) => kebabCase(key)) },
      this.config,
      this.opts,
    );
  }

  protected override get sortedCommands() {
    // oclif sorts commands alphabetically
    // we want to restore the order in which commands are defined in source
    // IMPROVE: make this configurable
    const commands = super.sortedCommands;
    return sortInKeyOrder(commands, (cmd) => cmd.id, Object.keys(allOclifCommands));
  }

  protected override formatCommands(commands: Array<Command.Loadable>): string {
    return super.formatCommands(commands);
  }

  protected override summary(cmd: Command.Loadable) {
    /**
     * Append aliases to summary
     */
    const summary = super.summary(cmd);
    if (!summary) return summary;

    // cmd.id would be full name with spaces
    const id = cmd.id.split(" ").at(-1)!;
    // each alias would be full name with semicolons
    // we want to only extract last component of full name and show it in help
    const aliases = new Set(cmd.aliases.map((alias) => alias.split(":").at(-1)!));
    aliases.delete(id);

    if (aliases.size) {
      return summary + ` (aliases: ${[...aliases].join(", ")})`;
    }
    return summary;
  }
}

/** Extract full command names, including aliases, from decorated class. */
function commandNames(command: DecoratedCommandClass) {
  const name = command[COMMAND_NAME];
  assertNotNull(name, `Command ${command.name} not decorated with with "@command"`);
  return [name, ...command.aliases];
}
