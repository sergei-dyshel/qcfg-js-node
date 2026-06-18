import { max, numberCompare } from "@sergei-dyshel/typescript/array";
import { enumUtil } from "@sergei-dyshel/typescript/enum";
import { assert } from "@sergei-dyshel/typescript/error";
import { objectKeys } from "@sergei-dyshel/typescript/object";
import type { CallSite } from "../callsites";

export enum LogLevel {
  TRACE = 1,
  DEBUG = 2,
  INFO = 3,
  WARN = 4,
  ERROR = 5,
  FATAL = 6,
}

export type LogLevelName = keyof typeof LogLevel;
export type LogLevelNameLowerCase = Lowercase<LogLevelName>;

export namespace LogLevels {
  export function toString(level: LogLevel) {
    return LogLevel[level] as LogLevelName;
  }

  export function toLowerCase(level: LogLevel) {
    return LogLevel[level].toLowerCase() as LogLevelNameLowerCase;
  }

  export function fromString(s: string): LogLevel | undefined {
    return LogLevel[s.toUpperCase() as LogLevelName];
  }

  export function addVerbosity(level: LogLevel, verbosity: number) {
    assert(verbosity >= 0);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- narrowing number to LogLevel enum
    return Math.max(level - verbosity, LogLevel.TRACE) as LogLevel;
  }

  export const strings = objectKeys(LogLevel);
  export const values = [...enumUtil(LogLevel).values()];

  /** Max length of log level string */
  export const maxLength = max(strings, (l1, l2) => numberCompare(l1.length, l2.length))!.length;
}

export type LogInstance = string | (() => string);

export interface LogRecord {
  /** Timestamp */
  date: Date;
  /** Loglevel */
  level: LogLevel;
  /** Function name */
  callSite: CallSite;
  /** Library module */
  module?: string;
  /** Object instance ID/descriptor */
  instance?: string;
  /** Log message */
  message: string;
  /** Arguments */
  args: unknown[];
}
