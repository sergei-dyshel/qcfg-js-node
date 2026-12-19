import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { assert } from "@sergei-dyshel/typescript/error";
import { pick } from "@sergei-dyshel/typescript/object";
import { removeSuffix } from "@sergei-dyshel/typescript/string";
import { Cmd } from "../cmdline-builder-ns";
import { Error, type RunOptions, noCheck, runCommand, withOutErr } from "./common";

type ParseFieldNames = keyof typeof LOG_FORMAT_FOR_PARSE;
type FieldType<T extends FieldName> = T extends `${string}Date` ? Date : string;
type FieldName<T extends ParseFieldNames = ParseFieldNames> = T extends `${infer B}DateStrictIso`
  ? `${B}Date`
  : T;

export type Entry = { [K in FieldName]: FieldType<K> };

export interface LogOptions {
  /** Limit the number of commits to output. */
  maxCount?: number;

  /** Commit message matches pattern */
  grep?: string;

  /**
   * Consider the limiting patterns to be fixed strings (don’t interpret pattern as a regular
   * expression).
   */
  fixedStrings?: boolean;

  /** Show commits more recent than a specific date (commit date) */
  after?: DateArgType;

  /** Show commits older than a specific date (commit date) */
  before?: DateArgType;

  color?: "always" | "never" | "auto";
}

/**
 * `git log`
 *
 * https://git-scm.com/docs/git-log
 *
 * This command only runs `git log` without parsing. For parsing use {@link parse}
 */
export async function raw(
  args?: string | string[],
  options?: {
    format?: string;
    date?: string;
    nullTerminated?: boolean;
  } & LogOptions &
    RunOptions,
) {
  return runCommand(
    "log",
    typeof args === "string" ? [args] : args,
    Cmd.schema({
      format: Cmd.string({ equals: true }),
      date: Cmd.string({ equals: true }),
      maxCount: Cmd.number({ equals: true }),
      grep: Cmd.string({ equals: true }),
      fixedStrings: Cmd.boolean(),
      after: Cmd.string({ equals: true }),
      before: Cmd.string({ equals: true }),
      color: Cmd.string({ equals: true }),
    }),
    { ...options, after: convertDate(options?.after), before: convertDate(options?.before) },
  );
}

/**
 * Run {@link raw} and parse output.
 *
 * Returns no entries for a repository without commits, and throws when git fails otherwise.
 */
export async function parse(
  args?: string | string[],
  options?: LogOptions & RunOptions,
): Promise<Entry[]> {
  const keys = Object.keys(LOG_FORMAT_FOR_PARSE);
  const formatStr = Object.values(LOG_FORMAT_FOR_PARSE).join("%x01");
  const result = await raw(args, {
    ...deepMerge(options, withOutErr, noCheck),
    format: `format:${formatStr}`,
    nullTerminated: true,
  });
  if (result.checkFails()) {
    if (result.stderr!.includes("does not have any commits yet")) return [];
    // the error of the failed command leaves out stderr, which holds the reason git gives
    throw new Error.Other(`git log failed: ${result.stderr!.trim()}`, {
      cause: result.checkError(),
    });
  }
  const output = result.stdout!;
  if (output === "") return [];
  return output.split("\0").map((commitOut) => {
    const fields = commitOut.split("\u{1}");
    assert(
      fields.length === keys.length,
      `Git logline does not match requested format: ${commitOut}`,
    );
    return Object.fromEntries(
      keys.map((key, i) =>
        key.endsWith("DateStrictIso")
          ? [removeSuffix(key, "StrictIso"), new Date(fields[i])]
          : [key, fields[i]],
      ),
    ) as Entry;
  });
}

/**
 * Git log format placeholders
 *
 * See {@link https://git-scm.com/docs/git-log#_pretty_formats}
 */
export const LOG_FORMAT = {
  hash: "%H",
  /** Abbreviated commit hash */
  abbrevHash: "%h",
  authorName: "%an",
  authorEmail: "%ae",
  /** Author email local-part (the part before the @ sign) */
  authorEmailLocal: "%al",
  /** Author date, short format (YYYY-MM-DD) */
  authorDateShort: "%as",
  /** Author date (format respects --date= option) */
  authorDate: "%ad",
  /** Author date, strict ISO 8601 format */
  authorDateStrictIso: "%aI",
  subject: "%s",
  body: "%b",
  committerName: "%cn",
  committerEmail: "%ce",
  /** Committer date, strict ISO 8601 format */
  committerDateStrictIso: "%cI",
  /** Committer date (format respects --date= option) */
  commitDate: "%cd",

  green: "%Cgreen",
  red: "%Cred",
  blue: "%Cblue",
  reset: "%Creset",
} as const;

/** Format placeholders to use for parsing git log */
const LOG_FORMAT_FOR_PARSE = pick(
  LOG_FORMAT,
  "hash",
  "authorName",
  "authorEmail",
  "authorDateStrictIso",
  "subject",
  "body",
  "committerName",
  "committerEmail",
  "committerDateStrictIso",
);

type DateArgType = string | Date;

function convertDate(date?: DateArgType) {
  if (date === undefined && typeof date === "string") return date;
  return date?.toString();
}
