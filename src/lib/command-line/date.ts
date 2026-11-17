import { RegExpWithNamedGroups, type RegExpWithNamedGroupsType } from "@sergei-dyshel/typescript";
import { assertNotNull, check, checkNotNull } from "@sergei-dyshel/typescript/error";
import type { timestampFormatsHelp } from "../optique";

const DATE_REGEX = new RegExpWithNamedGroups("^((?<year>\\d+)-)?(?<month>\\d+)-(?<day>\\d+)$");

const TIMESTAMP_REGEX = new RegExpWithNamedGroups(
  "^(((((?<year>\\d+)-)?(?<month>\\d+)-)?(?<day>\\d+))[. ])?((?<hour>\\d+)(:(?<minute>\\d+)(:(?<second>\\d+))?)?)?$",
);

// IMPROVE: support months (capital M)
const DURATION_REGEX = new RegExpWithNamedGroups(
  "^((?<weeks>\\d+)w)?((?<days>\\d+)d)?((?<hours>\\d+)h)?((?<minutes>\\d+)m)?$",
);

interface ParseDateOptions {
  now?: Date;
  /** Round to end of hour (e.g. 23:00 => 23:59:59) */
  roundEnd?: boolean;
}

/**
 * Help text for a CLI flag that takes a timestamp: the forms {@link parseTimestamp} accepts.
 *
 * REFACTOR: optique CLIs show the same text with {@link timestampFormatsHelp}. Drop this copy once
 * every CLI that shows it uses optique.
 */
export const TIMESTAMP_FORMATS_HELP =
  "A timestamp takes one of these forms:\n" +
  "- HH:MM or HH:MM:SS: that time of the day.\n" +
  "- MM-DD or YYYY-MM-DD: midnight at the start of that date.\n" +
  "- DD, MM-DD or YYYY-MM-DD, then a space or a '.' and HH:MM or HH:MM:SS: " +
  "that time on that date.\n" +
  "- A duration in weeks, days, hours and minutes, e.g. 30m or 1d12h: that long before now, " +
  "or for the end of a range with a start, that long after the start.\n" +
  "An omitted year, month or day is taken from now, " +
  "or for the end of a range with a start, from the start. " +
  "A timestamp later than now moves back by one unit of the most specific date part omitted, " +
  "e.g. a time alone by one day. " +
  "The end of a range with a start instead moves forward the same way " +
  "when it is not after the start.";

/**
 * Parse date/time range.
 *
 * If start/end timestamp is not provided, assume "now".
 */
export function parseDateRange(start?: string, end?: string, options?: ParseDateOptions) {
  const now = options?.now ?? new Date();
  const startDate = parseTimestamp(start, { ...options, now });
  const endDate = end ? parseTimestamp(end, { ...options, now, start: startDate }) : now;
  return { start: startDate, end: endDate };
}

/**
 * Like {@link parseDateRange} but do not assume "now" for missing start/end.
 */
export function parseOptionalDateRange(start?: string, end?: string, options?: ParseDateOptions) {
  const now = options?.now ?? new Date();
  const startDate = start ? parseTimestamp(start, { ...options, now }) : null;
  const endDate = end ? parseTimestamp(end, { ...options, now, start: startDate }) : undefined;
  return { start: startDate, end: endDate };
}

function myParseInt<D>(s: string | undefined, defaultValue: D): D | number {
  return s ? parseInt(s) : defaultValue;
}

/**
 * Parse start or end timestamp of time range.
 *
 * @param ts If undefined, assume "now".
 */
export function parseTimestamp(
  ts: string | undefined,
  options?: ParseDateOptions & {
    /**
     * When not undefined, we are parsing end timestamp (use `null` when start timestamp is missing)
     */
    start?: Date | null;
  },
) {
  const start = options?.start;
  const now = options?.now ?? new Date();
  // by default return inverval from one hour ago until now
  if (ts === undefined) return start ? now : new Date(now.getTime() - 60 * 60 * 1000);

  check(ts !== "", "Timestamp cannot be empty");
  const match =
    TIMESTAMP_REGEX.exec(ts) ??
    (DATE_REGEX.exec(ts) as unknown as RegExpWithNamedGroupsType<typeof TIMESTAMP_REGEX> | null);
  if (!match) {
    const match = DURATION_REGEX.exec(ts);
    checkNotNull(match, `Invalid timestamp format: ${ts}`);

    const totalDuration =
      (myParseInt(match.groups?.minutes, 0) +
        (myParseInt(match.groups?.hours, 0) +
          (myParseInt(match.groups?.days, 0) + myParseInt(match.groups?.weeks, 0) * 7) * 24) *
          60) *
      60;

    return start
      ? new Date(start.getTime() + totalDuration * 1000)
      : new Date(now.getTime() - totalDuration * 1000);
  }
  assertNotNull(match, `Invalid timestamp format: ${ts}`);

  const groups = match.groups!;
  const roundEnd = start !== undefined && options?.roundEnd;
  const second = groups.second ? parseInt(groups.second) : roundEnd ? 59 : 0;
  const minute = groups.minute ? parseInt(groups.minute) : roundEnd ? 59 : 0;
  const hour = groups.hour ? parseInt(groups.hour) : roundEnd ? 23 : 0;

  const base = start ?? now;

  const day = myParseInt(groups.day, base.getDate());
  const month = myParseInt(groups.month, base.getMonth() + 1) - 1;
  const year = myParseInt(groups.year, base.getFullYear());

  const date = new Date(year, month, day, hour, minute, second);

  /*
   * A start later than now, or an end not after the start, is moved by one unit of the most
   * specific omitted part: a time alone to the previous (next) day, a day without a month to the
   * previous (next) month, and so on. A timestamp given with its year is kept as it is.
   */
  const shift = groups.year
    ? undefined
    : groups.month
      ? { years: 1 }
      : groups.day
        ? { months: 1 }
        : { days: 1 };
  if (shift) {
    if (start) {
      if (date.getTime() <= start.getTime()) return dateAddDays(date, shift);
    } else if (date.getTime() > now.getTime()) {
      return dateSubtractDays(date, shift);
    }
  }

  return date;
}

export function dateAddTime(
  date: Date,
  delta: {
    weeks?: number;
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
    milliseconds?: number;
  },
) {
  const total =
    (delta.milliseconds ?? 0) +
    (delta.seconds ?? 0) * 1000 +
    (delta.minutes ?? 0) * 60 * 1000 +
    (delta.hours ?? 0) * 60 * 60 * 1000 +
    (delta.days ?? 0) * 24 * 60 * 60 * 1000 +
    (delta.weeks ?? 0) * 7 * 24 * 60 * 60 * 1000;

  return new Date(date.getTime() + total);
}

export function dateAddDays(date: Date, delta: { days?: number; months?: number; years?: number }) {
  const d = new Date(date);
  d.setFullYear(d.getFullYear() + (delta.years ?? 0));
  d.setMonth(d.getMonth() + (delta.months ?? 0));
  d.setDate(d.getDate() + (delta.days ?? 0));
  return d;
}

export function dateSubtractDays(
  date: Date,
  delta: { days?: number; months?: number; years?: number },
) {
  const neg = (a: number | undefined) => (a ? -a : undefined);
  return dateAddDays(date, {
    days: neg(delta.days),
    months: neg(delta.months),
    years: neg(delta.years),
  });
}

/** Make `Date` use UTC timezone by default */
export function useUTCzone() {
  process.env.TZ = "UTC";
}
