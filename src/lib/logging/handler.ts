import { mkdir, open } from "node:fs/promises";
import { dirname } from "node:path";
import type { InspectOptions } from "node:util";
import { ConsoleAppender, type LogAppender } from "./appender";
import type { LogLevel, LogRecord } from "./core";
import { LogFormatter, type LogFormatterOptions, type LogFormatterType } from "./formatter";

export interface LogHandlerType {
  level?: LogLevel;
  handle: (record: LogRecord) => void;
}

type LogFilter = (record: LogRecord) => boolean;

export interface BaseLogHandlerOptions {
  level?: LogLevel;
}

/** Minimal handler interface, with level filter and user-customizable filters */
export abstract class BaseLogHandler implements LogHandlerType {
  level?: LogLevel;

  protected constructor(options?: BaseLogHandlerOptions) {
    this.level = options?.level;
    this.filters.push((record) => this.level == undefined || record.level >= this.level);
  }

  abstract handle(record: LogRecord): void;

  protected shouldHandle(record: LogRecord): boolean {
    for (const filter of this.filters) if (!filter(record)) return false;
    return true;
  }

  protected filters: LogFilter[] = [];
}

/** Options accepted by {@link FileLogHandler.create}. */
export interface FileLogHandlerOptions extends BaseLogHandlerOptions {
  formatter?: LogFormatterOptions;
  inspectOptions?: InspectOptions;

  /** Whether to empty the file first instead of appending to it. */
  truncate?: boolean;
}

export interface LogHandlerOptions extends Omit<FileLogHandlerOptions, "truncate"> {
  dropArgs?: boolean;
  appenders?: LogAppender[];
}

export class LogHandler extends BaseLogHandler {
  readonly formatter: LogFormatterType;
  readonly appenders: LogAppender[];

  constructor(options?: LogHandlerOptions) {
    super(options);
    this.formatter = new LogFormatter(options?.formatter);
    this.appenders = options?.appenders ?? [
      new ConsoleAppender({ inspectOptions: options?.inspectOptions }),
    ];
  }

  override handle(record: LogRecord) {
    if (!this.shouldHandle(record)) return;
    const [logLine, args] = this.formatter.format(record);
    for (const appender of this.appenders) appender.append(logLine, args);
  }
}

/** {@link LogHandler} that appends to a file, creating its parent directory if missing. */
export class FileLogHandler extends LogHandler {
  private constructor(options: LogHandlerOptions) {
    super(options);
  }

  /**
   * Open `filename` for append, or truncated with {@link FileLogHandlerOptions.truncate} (creating
   * parent directories as needed), and return a handler writing to it.
   */
  static async create(filename: string, options?: FileLogHandlerOptions) {
    const { truncate, ...handlerOptions } = options ?? {};
    await mkdir(dirname(filename), { recursive: true });
    const filehandle = await open(filename, truncate ? "w" : "a");
    return new FileLogHandler({
      ...handlerOptions,
      appenders: [new ConsoleAppender({ filehandle, inspectOptions: options?.inspectOptions })],
    });
  }
}
