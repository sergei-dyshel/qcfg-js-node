import { group, merge, object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { map, multiple, optional, withDefault } from "@optique/core/modifiers";
import {
  argument,
  command,
  constant,
  flag,
  negatableFlag,
  option,
  passThrough,
} from "@optique/core/primitives";
import { defineProgram } from "@optique/core/program";
import { choice, integer, string } from "@optique/core/valueparser";
import { path, run } from "@optique/run";
import {
  LogHandler,
  type LogHandlerOptions,
  LogLevel,
  LogLevels,
  registerLogHandlers,
} from "./logging";

export type { InferValue } from "@optique/core/parser";
export type { Program } from "@optique/core/program";
export {
  argument,
  choice,
  command,
  constant,
  defineProgram,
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
  run,
  string,
  withDefault,
};

/** Standard `-v`/`--verbose` integer level option, defaulting to 0. */
export const verbose = object({
  verbose: map(
    multiple(
      option("-v", "--verbose", {
        description: message`Log verbosity level`,
      }),
    ),
    (v) => v.length,
  ),
});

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
