import { conditional, group, merge, object, or, seq } from "@optique/core/constructs";
import {
  commandLine,
  lineBreak,
  message,
  text,
  type Message,
  type MessageTerm,
} from "@optique/core/message";
import { map, multiple, optional, withDefault } from "@optique/core/modifiers";
import type { Parser } from "@optique/core/parser";
import {
  argument,
  command,
  constant,
  flag,
  negatableFlag,
  option,
  passThrough,
} from "@optique/core/primitives";
import type { Program, ProgramMetadata } from "@optique/core/program";
import type { OptionName } from "@optique/core/usage";
import {
  choice,
  float,
  integer,
  port,
  regExp,
  string,
  type NonEmptyString,
  type ValueParser,
} from "@optique/core/valueparser";
import { path, run, type RunOptions } from "@optique/run";
import { DateFormat, formatDate } from "@sergei-dyshel/typescript/datetime";
import { NonCriticalError } from "@sergei-dyshel/typescript/error";
import { dedent } from "@sergei-dyshel/typescript/string";
import { basename } from "node:path";
import { parseTimestamp, type TIMESTAMP_FORMATS_HELP } from "./command-line/date";
import {
  LogHandler,
  LogLevel,
  LogLevels,
  logCliError,
  registerLogHandlers,
  type LogHandlerOptions,
} from "./logging";

export type { InferValue } from "@optique/core/parser";
export {
  argument,
  choice,
  command,
  commandLine,
  conditional,
  constant,
  flag,
  float,
  group,
  integer,
  lineBreak,
  map,
  merge,
  message,
  multiple,
  negatableFlag,
  object,
  option,
  optional,
  or,
  passThrough,
  path,
  port,
  regExp,
  seq,
  string,
  text,
  withDefault,
};
export type { Message, NonEmptyString, OptionName, Parser, ValueParser };

/** Version reported by every CLI in the monorepo, none of them is versioned individually. */
const PROGRAM_VERSION = "1.0.0";

/**
 * Like {@link message} but dedents the template first, see {@link dedent}.
 *
 * Lets long help texts be written as indented multi-line template literals, one sentence per line.
 * The newlines are kept in the message, optique renders them as spaces when laying out help
 * output.
 */
export function dedentMessage(
  strings: TemplateStringsArray,
  ...values: readonly (MessageTerm | Message | string)[]
): Message {
  // Dedent the fragments joined by a character that can not appear in source, so that indentation
  // is computed over the whole template instead of each fragment separately.
  const dedented = dedent(strings.join("\0")).split("\0");
  return message(Object.assign(dedented, { raw: dedented }), ...values);
}

export interface RunProgramOptions {
  /**
   * Help section label for the built-in `--help` and `--version` options.
   *
   * Give it when the CLI groups its own top-level options under a label, so the built-ins render in
   * the same section. Without it they are listed with the untitled options, which {@link runProgram}
   * titles `Options` on a help page that lists commands.
   */
  group?: string;

  // REFACTOR: just union with RunOptions to avoid duplication of fields

  /**
   * Omit the usage synopsis from `--help` output, see {@link RunOptions.showUsage}.
   *
   * Parse errors keep their usage preamble ({@link runProgram} sets `aboveError: "usage"`, which
   * this does not affect).
   *
   * It also drops the synopsis from every subcommand's `--help`, except under a subcommand whose
   * `opt.command` sets its own `showUsage`.
   */
  showUsage?: boolean;

  /** Show the default value of each option in help output, see {@link RunOptions.showDefault}. */
  showDefault?: boolean;

  /** Show the valid values of each option in help output, see {@link RunOptions.showChoices}. */
  showChoices?: boolean;
}

/**
 * Create and run parser, with shared defaults applied.
 *
 * Always try use this helper instead of calling optique functions directly.
 */
export function runProgram<T>(
  parser: Parser<"sync", T>,
  metadata: Omit<ProgramMetadata, "name" | "version">,
  options?: RunProgramOptions,
): T {
  const prog: Program<"sync", T> = {
    parser,
    // the binary is bundled, so the program name is derived from how it was invoked
    metadata: { ...metadata, name: basename(process.argv[1]), version: PROGRAM_VERSION },
  };
  const builtinOption = { group: options?.group };
  // Options must stay an inline literal. The overload returning plain `T` is guarded on the options
  // type provably lacking `contexts`, which a variable typed `RunOptions` can not prove, so hoisting
  // them widens the return type to `T | Promise<T>`.
  return run(prog, {
    help: { option: builtinOption },
    version: { value: PROGRAM_VERSION, option: builtinOption },
    // IMPROVE: fix the colors for option names, and enable globally
    colors: false,
    aboveError: "usage",
    errorUsage: "command",
    termWidth: "auto",
    // REFACTOR: turn showDefault and showChoices on for every CLI, and remove custom
    // default/choices from help strings
    /** `shcomp` relies on option to create the completion script */
    completion: { option: { names: ["--completion"], hidden: true } },
    helpSections: { commands: "Commands", options: "Options" },
    showUsage: options?.showUsage,
    showDefault: options?.showDefault ? { prefix: " [default: ", suffix: "]" } : undefined,
    showChoices: options?.showChoices,
  });
}

/**
 * Build the standard `-v`/`--verbose` integer level option, defaulting to 0.
 */
// REFACTOR: accept a default log level and/or custom description. Update all users with default
// log level or text.
export function verbose() {
  // built on call: a parser built at load time would keep optique in every bundle of this package
  return object({
    verbose: map(
      multiple(
        option("-v", "--verbose", {
          description: message`Log verbosity level.`,
        }),
      ),
      (v) => v.length,
    ),
  });
}

/**
 * Build a value parser for a timestamp in one of the forms {@link parseTimestamp} accepts.
 */
export function timestamp(options?: { metavar?: NonEmptyString }): ValueParser<"sync", Date> {
  return {
    mode: "sync",
    metavar: options?.metavar ?? "TIMESTAMP",
    placeholder: new Date(0),
    parse(input) {
      try {
        return { success: true, value: parseTimestamp(input) };
      } catch (err) {
        if (!(err instanceof NonCriticalError)) throw err;
        return { success: false, error: message`Expected a valid timestamp, but got ${input}.` };
      }
    },
    format: (value) => formatDate(value, DateFormat.WITH_SECONDS),
  };
}

/**
 * Build the help text for a timestamp option: the forms {@link parseTimestamp} accepts.
 *
 * NOTE: {@link TIMESTAMP_FORMATS_HELP} holds the same text for oclif CLIs, so change both together.
 */
export function timestampFormatsHelp(): Message {
  return dedentMessage`
    A timestamp takes one of these forms:${lineBreak()}
    - HH:MM or HH:MM:SS: that time of the day.${lineBreak()}
    - MM-DD or YYYY-MM-DD: midnight at the start of that date.${lineBreak()}
    - DD, MM-DD or YYYY-MM-DD, then a space or a ${"."} and HH:MM or HH:MM:SS:
    that time on that date.${lineBreak()}
    - A duration in weeks, days, hours and minutes, e.g. ${"30m"} or ${"1d12h"}:
    that long before now,
    or for the end of a range with a start, that long after the start.${lineBreak()}
    An omitted year, month or day is taken from now,
    or for the end of a range with a start, from the start.
    A timestamp later than now moves back by one unit of the most specific date part omitted,
    e.g. a time alone by one day.
    The end of a range with a start instead moves forward the same way
    when it is not after the start.`;
}

/**
 * Initialize logging based on the {@link verbose} option in parsed CLI options.
 *
 * The log level is computed from `options.verbose` on top of `loggingOptions.baseLogLevel` (default
 * {@link LogLevel.WARN}). Any other {@link LogHandlerOptions} fields are forwarded to the underlying
 * {@link LogHandler}.
 */
export function configureLogging(
  options: { verbose: number },
  loggingOptions: Omit<LogHandlerOptions, "level"> & { baseLogLevel?: LogLevel } = {},
) {
  const { baseLogLevel = LogLevel.WARN, ...handlerOptions } = loggingOptions;
  registerLogHandlers(
    new LogHandler({
      ...handlerOptions,
      level: LogLevels.addVerbosity(baseLogLevel, options.verbose),
    }),
  );
}

/**
 * Report an error that escaped a CLI's main function and mark the process as failed.
 *
 * Expected errors (missing file, wrong directory) are shown as a bare message; the error name, its
 * stack and any attached data are added only from the second `-v` on. A {@link NonCriticalError} is
 * always a bare message, logged at its severity. Call it from the `catch` in `main()` and never
 * exit the process directly.
 */
export function handleError(err: unknown, options: { verbose: number }) {
  logCliError(err, options.verbose);
  process.exitCode = 1;
}
