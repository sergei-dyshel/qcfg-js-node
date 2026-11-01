import { formatDate } from "@sergei-dyshel/typescript/datetime";
import { basename } from "node:path";
import { shortenSourcePath } from "../callsites";
import { LogLevels } from "./core";
import type {
  BaseLogFormatOptions,
  LogFormatOptions,
  LogFormatTemplate,
  LogLineComponent,
} from "./formatter";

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

/** Like {@link SHORT} but without level */
export const SHORT_BASE = [instance, message];

/** Like {@link FULL} but without date and level */
export const FULL_BASE = [location, func, module, instance, message];

export const DEFAULT = SHORT_BASE;
