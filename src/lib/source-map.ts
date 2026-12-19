/**
 * @file Mapping of positions in bundled code to the original sources through source maps.
 *
 *   Substitues external modules like `source-map-support`.
 *
 *   Each source map is loaded once per process and shared by all bundled copies of this library in
 *   it. Frames of registered bundles in error stack traces are mapped to their sources as well.
 *
 *   NOTE: do not switch the lookup to Node's built-in `SourceMap` class. For a position on a
 *   generated line without mappings, its `findEntry` returns the last mapping of an earlier line,
 *   and it returns a mapping without a source as if it had one.
 *
 *   NOTE: after a non-trivial change to this file, run `npx qcfg-build run src/test/logging-test.ts`
 *   and check that it passes.
 */

import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import { DefaultMap } from "@sergei-dyshel/typescript/map";
import { closeSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { isAbsolute } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Number of bytes at the end of a generated file searched for its `sourceMappingURL` comment. */
const SOURCE_MAPPING_URL_TAIL_BYTES = 4096;

/** Position in a source file, with 1-based line and column. */
export interface Position {
  file: string;
  line: number;
  column: number;
}

/** Find the original position of a position in generated code, 1-based as V8 reports it. */
export function findOriginalPosition(
  file: string,
  line: number,
  column: number,
): Position | undefined {
  return getSourceMapRegistry().lookups.get(file)(line, column);
}

/**
 * Map the frames of a generated file in error stack traces to their original sources.
 */
export function installStackTraceMapping(file: string) {
  getSourceMapRegistry().mappedFiles.add(file);
  installStackTraceFormatter();
}

// PRIVATE

/** Lookup of original positions in one generated file, made by the copy that parsed its map. */
type PositionLookup = (line: number, column: number) => Position | undefined;

/** Source map state shared by the copies of this module in one process, one copy per bundle. */
interface SourceMapRegistry {
  /** Position lookups by generated file name as V8 reports it, loaded on first use. */
  lookups: DefaultMap<string, PositionLookup>;

  /** Generated files whose stack frames the installed formatter maps, registered by all copies. */
  mappedFiles: Set<string>;

  /** Whether a copy has set its stack trace formatter, which then serves all copies. */
  stackHookInstalled: boolean;
}

/** Lookup of a generated file without a source map. */
const NO_SOURCE_MAP: PositionLookup = () => undefined;

/**
 * Get the process-wide {@link SourceMapRegistry}, creating it on first use.
 */
function getSourceMapRegistry(): SourceMapRegistry {
  /*
   * `Error.prepareStackTrace` holds one stack trace formatter for the whole process, but every
   * bundle that includes this module has its own copy of it, e.g. each extension in a VSCode
   * extension host. With module variables, the copy that sets its formatter last would map only
   * its own files, and the stack frames of the other bundles would stay unmapped. The registry is
   * kept on `globalThis` instead, so all copies share the files to map and the loaded maps.
   *
   * A loaded map is shared as a lookup made by the copy that parsed it, since copies can bundle
   * different versions of `trace-mapping`. Copies can also come from different versions of this
   * module, so the key is versioned: bump it whenever the layout of the registry changes.
   */
  const key = Symbol.for("@sergei-dyshel/node/source-map/v3");
  const global = globalThis as unknown as Record<symbol, SourceMapRegistry | undefined>;
  return (global[key] ??= {
    lookups: new DefaultMap(loadPositionLookup),
    mappedFiles: new Set(),
    stackHookInstalled: false,
  });
}

/**
 * Load the source map linked from a generated file and make a position lookup out of it.
 */
function loadPositionLookup(file: string): PositionLookup {
  try {
    let generatedUrl: URL;
    if (file.startsWith("file:")) generatedUrl = new URL(file);
    else if (isAbsolute(file)) generatedUrl = pathToFileURL(file);
    else return NO_SOURCE_MAP;

    const mappingUrl = readSourceMappingUrl(generatedUrl);
    if (mappingUrl === undefined) return NO_SOURCE_MAP;
    const mapUrl = new URL(mappingUrl, generatedUrl);
    if (mapUrl.protocol !== "file:") return NO_SOURCE_MAP;
    // resolves the map's sources against its URL and source root
    const map = new TraceMap(readFileSync(mapUrl, "utf8"), mapUrl.href);
    // keep the form V8 used for the generated file: a URL for ES modules, a path otherwise
    const toFile = (url: string) =>
      file.startsWith("file:") || !url.startsWith("file:") ? url : fileURLToPath(url);

    return (line, column) => {
      if (!(line >= 1 && column >= 1)) return undefined;
      // trace-mapping takes and returns 0-based columns, V8 reports 1-based ones
      const origin = originalPositionFor(map, { line, column: column - 1 });
      if (origin.source === null) return undefined;
      return { file: toFile(origin.source), line: origin.line, column: origin.column + 1 };
    };
  } catch {
    return NO_SOURCE_MAP;
  }
}

/**
 * Read the URL in the `sourceMappingURL` comment that ends a generated file.
 */
function readSourceMappingUrl(url: URL): string | undefined {
  const fd = openSync(url, "r");
  try {
    const size = fstatSync(fd).size;
    const length = Math.min(size, SOURCE_MAPPING_URL_TAIL_BYTES);
    const tail = Buffer.alloc(length);
    readSync(fd, tail, 0, length, size - length);
    return /\/\/[#@] sourceMappingURL=(\S+)\s*$/.exec(tail.toString("utf8"))?.[1];
  } finally {
    closeSync(fd);
  }
}

/**
 * Set the stack trace formatter, unless a copy of this module in the process has set it already.
 */
function installStackTraceFormatter() {
  const registry = getSourceMapRegistry();
  // the formatter of any copy maps the files of all copies, so the first one stays
  if (registry.stackHookInstalled) return;
  registry.stackHookInstalled = true;
  // eslint-disable-next-line unicorn/no-nonstandard-builtin-properties -- Error.prepareStackTrace is the V8 stack trace API
  Error.prepareStackTrace = formatStackTrace;
}

/**
 * Format an error stack trace like V8, with the frames of registered files mapped to their sources.
 */
function formatStackTrace(error: Error, callSites: NodeJS.CallSite[]): string {
  // same header as source-map-support and VSCode's extension host write
  const header = `${error.name || "Error"}: ${error.message || ""}`;
  return header + callSites.map((callSite) => `\n    at ${formatStackFrame(callSite)}`).join("");
}

/**
 * Get V8's text of a stack frame, with the generated location replaced by the original one.
 */
function formatStackFrame(callSite: NodeJS.CallSite): string {
  const text = callSite.toString();
  try {
    const file = callSite.getFileName();
    const line = callSite.getLineNumber();
    const column = callSite.getColumnNumber();
    if (!file || line === null || column === null || !getSourceMapRegistry().mappedFiles.has(file))
      return text;
    const position = findOriginalPosition(file, line, column);
    if (!position) return text;
    const generated = `${file}:${line}:${column}`;
    const index = text.lastIndexOf(generated);
    if (index === -1) return text;
    const original = `${position.file}:${position.line}:${position.column}`;
    return text.slice(0, index) + original + text.slice(index + generated.length);
  } catch {
    // an exception thrown here would surface from the `stack` property of the error
    return text;
  }
}
