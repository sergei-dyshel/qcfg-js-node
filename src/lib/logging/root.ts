import { causedByInstance, NonCriticalError } from "@sergei-dyshel/typescript/error";
import { LogLevel } from "./core";
import { type ErrorFormatOptions, Logger } from "./logger";

export class RootLogger extends Logger {
  protected constructor() {
    super();
  }

  private static readonly theLogger = new RootLogger();
  static get() {
    return RootLogger.theLogger;
  }
}

export function log(level: LogLevel, message: string, ...args: unknown[]) {
  RootLogger.get().log(level, message, ...args);
}

export function trace(message: string, ...args: unknown[]) {
  log(LogLevel.TRACE, message, ...args);
}

export function debug(message: string, ...args: unknown[]) {
  log(LogLevel.DEBUG, message, ...args);
}

export function info(message: string, ...args: unknown[]) {
  log(LogLevel.INFO, message, ...args);
}

export function warn(message: string, ...args: unknown[]) {
  log(LogLevel.WARN, message, ...args);
}

export function error(message: string, ...args: unknown[]) {
  log(LogLevel.ERROR, message, ...args);
}

export function fatal(message: string, ...args: unknown[]) {
  log(LogLevel.FATAL, message, ...args);
}

export function logError(error: unknown, options?: ErrorFormatOptions) {
  RootLogger.get().logError(error, options);
}

/**
 * Log an error that ends a CLI, with as much detail as its verbosity level asks for.
 *
 * A {@link NonCriticalError} anywhere in the cause chain is shown as a bare message at its severity.
 * Any other error gets its name, stack and data only from verbosity level 2 on.
 */
export function logCliError(error: unknown, verbose: number) {
  const nonCritical = causedByInstance(error, NonCriticalError);
  if (nonCritical) {
    logError(error, {
      level: nonCritical.severity === "warn" ? LogLevel.WARN : LogLevel.ERROR,
      hideName: true,
      hideStack: true,
    });
    return;
  }
  const hideVerbose = verbose < 2;
  logError(error, { hideName: hideVerbose, hideStack: hideVerbose, showData: !hideVerbose });
}
