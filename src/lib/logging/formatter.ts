import { formatDate } from "@sergei-dyshel/typescript/datetime";
import { basename } from "node:path";
import { inspect as nodeInspect, type InspectOptions } from "node:util";
import type { ColorizeFunction } from "../ansi-color";
import { shortenSourcePath } from "../callsites";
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

/** Helpers for customizing log format */
export namespace LogFormat {
  //
  // log components
  //

  export const date: LogLineComponent<LogFormatOptions> = (record, format) => {
    // using Unicode tokens https://www.unicode.org/reports/tr35/tr35-dates.html#Date_Field_Symbol_Table
    let formatStr = "HH:mm:ss";
    if (!format?.date?.omitDate) formatStr = "yyyy-MM-dd " + formatStr;
    if (format?.date?.showMilliseconds) formatStr += ".SSS";

    return formatDate(record.date, formatStr);
  };

  export const level: LogLineComponent<LogFormatOptions> = (record, format) => {
    const str = LogLevels.toString(record.level).padEnd(LogLevels.maxLength);
    const options = format?.level?.[LogLevels.toLowerCase(record.level)];
    return options?.colorizeLevel?.(str) ?? str;
  };

  export const location: LogLineComponent<BaseLogFormatOptions> = (record, format) => {
    const options = format?.location;
    const fullPath = record.callSite.file;
    const baseName = basename(fullPath);
    let filename = options?.relativePath ? shortenSourcePath(fullPath) : baseName;
    if (options?.fileColor) filename = options.fileColor(filename);
    let base = `${filename}:${record.callSite.line}`;
    if (options?.showColumn) base += `:${record.callSite.column}`;
    return base;
  };

  export const func: LogLineComponent = (record) => record.callSite.function + "()";

  export const message: LogLineComponent = (record) => record.message;

  export const module: LogLineComponent = (record) =>
    record.module && record.module != "" ? `[${record.module}]` : "";

  export const instance: LogLineComponent = (record) =>
    record.instance ? `{${record.instance}}` : "";

  //
  // Predefined templates
  //

  /** Only message */
  export const MSG_ONLY: LogFormatTemplate = [message];

  export const INSTANCE_AND_MSG: LogFormatTemplate = [instance, message];

  /** Omit location data */
  export const SHORT = [level, instance, message];

  /** Full log line, including all components */
  export const FULL = [date, level, location, func, module, instance, message];

  // "BASE" versions are for log handlers that have their own handling of date and level

  // eslint-disable-next-line jsdoc/no-undefined-types
  /** Like {@link LogFormat.SHORT} but without level */
  export const SHORT_BASE = [instance, message];

  // eslint-disable-next-line jsdoc/no-undefined-types
  /** Like {@link LogFormat.FULL} but without date and level */
  export const FULL_BASE = [location, func, module, instance, message];

  export const DEFAULT = SHORT_BASE;
}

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
type LogFormatTemplate<Options = any> = (LogLineComponent<Options> | string)[];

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
 * Standard components like data, level, structured args should be handled by the handler.
 */
export class BaseLogFormatter implements LogFormatterType {
  /** Can be changed in runtime */
  template?: LogFormatTemplate<BaseLogFormatOptions>;

  constructor(readonly options?: BaseLogFormatterOptions) {
    this.template = options?.template;
  }

  format(record: LogRecord) {
    const parts: string[] = [];
    for (const component of this.template ?? LogFormat.SHORT_BASE) {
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
  declare template?: LogFormatTemplate<LogFormatOptions>;

  private serialize?: LogSerialize;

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
