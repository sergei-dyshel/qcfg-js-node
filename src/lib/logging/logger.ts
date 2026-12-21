import { formatError, LoggableError } from "@sergei-dyshel/typescript/error";
import {
  formatErrorStackFrame,
  getCallsite,
  parseErrorStack,
  type StackFrameFormatOptions,
} from "../callsites";
import { LogLevel, type LogRecord } from "./core";
import { LogHandler, type LogHandlerType } from "./handler";

export function registerLogHandlers(...handlers: LogHandlerType[]) {
  allHandlers.push(...handlers);
}

export function getLogHandlers(): readonly LogHandlerType[] {
  return allHandlers;
}

export interface ErrorFormatOptions {
  /**
   * Prefix error message with this string
   *
   * NOTE: prepended to the message without any separators.
   */
  prefix?: string;

  /** By default use ERROR */
  level?: LogLevel;

  /** Hide error class name */
  hideName?: boolean;

  /** Hide stack */
  hideStack?: boolean;

  /** Show LoggableError data */
  showData?: boolean;

  stackFrameFormat?: StackFrameFormatOptions;
}

export interface LoggerOptions {
  parent?: Logger;
  level?: LogLevel;
  now?: () => Date;
}

export class Logger {
  readonly parent?: Logger;
  level?: LogLevel;

  constructor(private readonly options?: LoggerOptions) {
    this.level = options?.level;
    this.parent = options?.parent;
  }

  log(level: LogLevel, message: string, ...args: unknown[]) {
    // Skip frames for log, logImpl
    this.logImpl(level, 1, message, args);
  }

  logCallDepth(level: LogLevel, callDepth: number, message: string, ...args: unknown[]) {
    this.logImpl(level, callDepth, message, args);
  }

  trace(message: string, ...args: unknown[]) {
    this.logWithLevel(LogLevel.TRACE, message, args);
  }

  debug(message: string, ...args: unknown[]) {
    this.logWithLevel(LogLevel.DEBUG, message, args);
  }

  info(message: string, ...args: unknown[]) {
    this.logWithLevel(LogLevel.INFO, message, args);
  }

  warn(message: string, ...args: unknown[]) {
    this.logWithLevel(LogLevel.WARN, message, args);
  }

  error(message: string, ...args: unknown[]) {
    this.logWithLevel(LogLevel.ERROR, message, args);
  }

  fatal(message: string, ...args: unknown[]) {
    this.logWithLevel(LogLevel.FATAL, message, args);
  }

  /**
   * Log the error with its stack trace, followed by its chain of causes.
   */
  logError(error: unknown, options?: ErrorFormatOptions) {
    let msg = (options?.prefix ?? "") + formatError(error, options);
    if (!options?.hideStack && error instanceof Error && error.stack) {
      msg += Logger.formatStack(error, options);
    }
    const data = options?.showData && error instanceof LoggableError ? (error.data ?? []) : [];
    if (data.length > 0) msg += "\nError data: ";
    this.logImpl(options?.level ?? LogLevel.ERROR, 1, msg, data);
    const cause = error instanceof Error ? error.cause : undefined;
    // IMPROVE: stop at a cause already logged, since a cycle of causes overflows the stack
    if (cause && !Logger.isEmptyCause(cause))
      this.logError(cause, { ...options, prefix: "Caused by: " });
  }

  // protected

  // eslint-disable-next-line @typescript-eslint/no-empty-function, class-methods-use-this -- subclasses override it
  protected augumentRecord(_: LogRecord) {}

  // private

  /**
   * Format the stack trace of the error to append to the message, without the runtime's frames.
   */
  private static formatStack(error: Error, options: ErrorFormatOptions | undefined) {
    try {
      const filteredFrames = parseErrorStack(error.stack!)
        .filter(
          (frame) =>
            !frame.file ||
            (!frame.file.startsWith("node:") &&
              !frame.file.includes("ts-node/src/index.ts") &&
              !frame.file.includes("/qcfg-js-typescript/src/error.ts") &&
              !frame.file.includes("extensionHostProcess.js")),
        )
        .map((frame) => formatErrorStackFrame(frame, options?.stackFrameFormat));
      return "\n" + filteredFrames.join("\n");
    } catch (err) {
      return `\n(Couldn not parse error stack trace: ${String(err)})\n${error.stack}`;
    }
  }

  /**
   * Check whether the cause is an object without own keys that is not an error.
   */
  private static isEmptyCause(cause: unknown) {
    // got gives each of its HTTP errors an empty object as cause, which adds nothing to the message
    return (
      typeof cause === "object" &&
      cause !== null &&
      !(cause instanceof Error) &&
      Reflect.ownKeys(cause).length === 0
    );
  }

  private logWithLevel(level: LogLevel, message: string, args: unknown[]) {
    // this function is called from debug, info etc.
    // so we need to skip frames for log function, logWithLevel, logImpl,
    this.logImpl(level, 2, message, args);
  }

  private logImpl(logLevel: LogLevel, callDepth: number, message: string, args: unknown[]) {
    if (this.level && logLevel < this.level) return;
    const record: LogRecord = {
      message,
      level: logLevel,
      date: this.options?.now?.() ?? new Date(),
      /**
       * OPTIMIZE: a stack trace is captured even for a record every handler drops by level.
       *
       * One way to solve: add
       *
       *     handler.shouldLog(logLevel) => { needsCallsite?: boolean }
       *
       * That tell if handler logs this record and whether it requires callsite information.
       */
      callSite: getCallsite(1 + callDepth),
      args,
    };
    this.augumentRecord(record);
    if (allHandlers.length === 0) registerLogHandlers(new LogHandler());
    for (const handler of allHandlers) handler.handle(record);
  }
}

const allHandlers: LogHandlerType[] = [];
