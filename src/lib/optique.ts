import { group, merge, object, or, seq } from "@optique/core/constructs";
import { message, type Message, type MessageTerm } from "@optique/core/message";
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
import { choice, integer, regExp, string, type NonEmptyString } from "@optique/core/valueparser";
import { path, run, type RunOptions } from "@optique/run";
import { dedent } from "@sergei-dyshel/typescript/string";
import { basename } from "node:path";
import {
  LogHandler,
  LogLevel,
  LogLevels,
  logError,
  registerLogHandlers,
  type LogHandlerOptions,
} from "./logging";

export type { InferValue } from "@optique/core/parser";
export {
  argument,
  choice,
  command,
  constant,
  flag,
  group,
  integer,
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
  regExp,
  seq,
  string,
  withDefault,
};
export type { NonEmptyString, Parser };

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
   * the same section instead of an unlabelled one. Without it they stay ungrouped.
   */
  group?: string;

  /**
   * Omit the usage synopsis from `--help` output, see {@link RunOptions.showUsage}.
   *
   * Parse errors keep their usage preamble ({@link runProgram} sets `aboveError: "usage"`, which
   * this does not affect).
   *
   * DEP: despite being documented as a root-help setting, this also drops the synopsis from every
   * subcommand's `--help`, see https://github.com/dahlia/optique/issues/1020
   */
  showUsage?: boolean;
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
    // REFACTOR: enable showDefault and showChoices and remove custom default/choices from help strings
    /** `shcomp` relies on option to create the completion script */
    completion: { option: { names: ["--completion"], hidden: true } },
    showUsage: options?.showUsage,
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
 * Initialize logging based on the {@link verbose} option in parsed CLI options.
 *
 * The log level is computed from `options.verbose` on top of `loggingOptions.baseLogLevel` (default
 * {@link LogLevel.WARN}). Any other {@link LogHandlerOptions} fields are forwarded to the underlying
 * {@link LogHandler}.
 */
export function configureLogging(
  options: { verbose: number },
  loggingOptions?: Omit<LogHandlerOptions, "level"> & { baseLogLevel?: LogLevel },
) {
  const { baseLogLevel = LogLevel.WARN, ...handlerOptions } = loggingOptions ?? {};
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
 * stack and any attached data are added only from the second `-v` on. Call it from the `catch` in
 * `main()` — never exit the process directly.
 */
export function handleError(err: unknown, options: { verbose: number }) {
  const hideVerbose = options.verbose < 2;
  // TODO: handle NonCriticalError, which is logged like any other error: at ERROR, exit code 1
  logError(err, { hideName: hideVerbose, hideStack: hideVerbose, showData: !hideVerbose });
  process.exitCode = 1;
}
