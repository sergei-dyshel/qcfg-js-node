import { inspect as nodeInspect, type InspectOptions } from "node:util";
import type { ColorizeFunction } from "../ansi-color";
import { LogLevels, type LogLevelNameLowerCase, type LogRecord } from "./core";

const DEFAULT_SEPARATOR = " ";

export interface LogFormatterType {
  format: (_: LogRecord) => readonly [string, unknown[]];
}

/**
 * Function that formats specific log record component according to the options.
 *
 * Parametrized by options type.
 */
export type LogLineComponent<Options = any> = (record: LogRecord, format?: Options) => string;

/*
 * `LogFormat` is a module behind a namespace re-export rather than a `namespace` block: esbuild
 * never tree-shakes the IIFE a namespace compiles to, so the `date` component kept date-fns in every
 * bundle that logs, while with a module each bundle keeps only the components its templates use.
 */
import * as LogFormat from "./log-format";

export { LogFormat };

/**
 * See {@link BaseLogFormatter} for details.
 */
export interface BaseLogFormatOptions {
  location?: {
    /** Show column number beside line number */
    showColumn?: boolean;

    /**
     * If set, log line will show path relative to library root. Otherwise only base file name will
     * be shown.
     */
    relativePath?: boolean;

    /** Color to apply to source file path */
    fileColor?: ColorizeFunction;
  };

  /**
   * Separates between log line components.
   *
   * Defaults to {@link DEFAULT_SEPARATOR}
   */
  separator?: string;
}

export interface LogFormatOptions extends BaseLogFormatOptions {
  date?: {
    omitDate?: boolean;
    showMilliseconds?: boolean;
  };

  /** Override options per log level */
  level?: Partial<
    Record<
      LogLevelNameLowerCase,
      {
        colorizeLevel?: ColorizeFunction;
        colorizeLine?: ColorizeFunction;
      }
    >
  >;
}

/**
 * Combination of component formatters that describes full format for a log record.
 */
export type LogFormatTemplate<Options = any> = (LogLineComponent<Options> | string)[];

export interface BaseLogFormatterOptions {
  /** Format of specific log line components */
  format?: LogFormatOptions;

  /**
   * Log line template that specifies which components to use.
   *
   * One should normally only use string literals and pre-made components from {@link LogFormat}.
   */
  template?: LogFormatTemplate<BaseLogFormatOptions>;
}

/** Function that converts a log argument to string. */
export type LogSerialize = (arg: unknown) => string;

export interface SerializeOptions {
  /**
   * Serialize arguments to end of log line, should be used for text-only appenders.
   *
   * - `true` — serialize using {@link nodeInspect}
   * - Function — serialize using custom {@link LogSerialize} function
   * - `undefined/false` (default) — don't serialize, pass args through as-is
   */
  serialize?: boolean | LogSerialize;
}

export interface LogFormatterOptions extends BaseLogFormatterOptions, SerializeOptions {
  template?: LogFormatTemplate<LogFormatOptions>;
}

/**
 * Formats only components specific to this logging framework.
 *
 * Standard components, such as the log level, should be handled by the handler.
 */
export class BaseLogFormatter implements LogFormatterType {
  constructor(readonly options?: BaseLogFormatterOptions) {}

  format(record: LogRecord) {
    const parts: string[] = [];
    for (const component of this.options?.template ?? LogFormat.SHORT_BASE) {
      const part =
        typeof component === "string" ? component : component(record, this.options?.format);
      if (part !== "") parts.push(part);
    }
    return [this.join(parts), record.args] as const;
  }

  protected join(parts: string[]) {
    return parts.join(this.options?.format?.separator ?? DEFAULT_SEPARATOR);
  }
}

export class LogFormatter extends BaseLogFormatter {
  declare options?: LogFormatterOptions;

  private readonly serialize?: LogSerialize;

  constructor(options?: LogFormatterOptions) {
    super(options);
    this.serialize =
      typeof options?.serialize === "function"
        ? options.serialize
        : options?.serialize === true
          ? LogSerialize.Default
          : undefined;
  }

  override format(record: LogRecord) {
    let [logLine] = super.format(record);

    const colorizeLine =
      this.options?.format?.level?.[LogLevels.toLowerCase(record.level)]?.colorizeLine;
    if (colorizeLine) logLine = colorizeLine(logLine);

    const parts: string[] = [logLine];
    if (this.serialize) parts.push(record.args.map(this.serialize).join(" "));
    return [this.join(parts), this.serialize ? [] : record.args] as const;
  }
}

export namespace LogSerialize {
  export function inspect(options?: InspectOptions): LogSerialize {
    return (arg) => nodeInspect(arg, options);
  }

  /**
   * Default serialization function
   *
   * Uses {@link inspect} with default options.
   */
  export const Default = inspect();

  /**
   * Default placeholdr for truncated arguments.
   */
  export const defaultPlaceholder = "<truncated>";

  /**
   * Limit serialization function by length - return placeholder if too long.
   */
  export function limitLength(
    options: {
      maxLength?: number;
      maxLines?: number;
      placeholder?: string;
    },
    serialize?: LogSerialize,
  ): LogSerialize {
    return (arg) => {
      const str = (serialize ?? Default)(arg);
      const placeholder = options.placeholder ?? defaultPlaceholder;
      if (options.maxLength && str.length > options.maxLength) return placeholder;
      if (options.maxLines && (str.match(/\n/g) ?? "").length > options.maxLines)
        return placeholder;
      return str;
    };
  }
}
