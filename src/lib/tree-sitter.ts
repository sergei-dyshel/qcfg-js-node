/**
 * @file Parsing of source code into syntax trees with the tree-sitter language pack.
 *
 *   Wraps the tree-sitter language pack, a native addon that downloads a language into a per-user
 *   cache the first time it is used. Node positions count columns in UTF-8 bytes, and every
 *   accessor of a node returns a new object, so nodes are compared by kind and byte range rather
 *   than by reference. A change of a text converts to an edit of its tree, after which the next
 *   parse reuses what the change left intact.
 */

import { assert, LoggableError } from "@sergei-dyshel/typescript/error";
import type { InputEdit, Parser, Point, ProcessConfig } from "@xberg-io/tree-sitter-language-pack";
import {
  cacheDir,
  cleanCache,
  detectLanguageFromPath,
  download,
  downloadAll,
  downloadedLanguages,
  getParser,
  manifestLanguages,
  Node,
  process as packProcess,
  Tree,
} from "@xberg-io/tree-sitter-language-pack";
import { ModuleLogger } from "./logging";
import { perfTimerify, perfTimerifyMethod } from "./performance";
import type { OffsetIndex, TextChange } from "./unicode";

const DEFAULT_PARSE_TIMEOUT_MS = 5000;

export type { Point, ProcessConfig };
export {
  cacheDir,
  cleanCache,
  detectLanguageFromPath,
  download,
  downloadAll,
  downloadedLanguages,
  manifestLanguages,
  Node,
  Tree,
};

/** Change of a text with its range also in lines and UTF-16 characters, as VSCode reports it. */
export interface DocumentChange extends TextChange {
  /** Replaced range, from the line and the UTF-16 character of its start to those of its end. */
  readonly range: {
    readonly start: { readonly line: number; readonly character: number };
    readonly end: { readonly line: number; readonly character: number };
  };
}

/** Parse the source and extract the file intelligence the config asks for, e.g. its imports. */
export const processSource = perfTimerify(function processSource(
  source: string,
  config?: ProcessConfig,
) {
  return packProcess(source, config);
});

/**
 * Whether two nodes are the same node, or both absent.
 *
 * NOTE: nodes have no identity of their own, so two nodes of the same kind spanning the same bytes
 * compare equal, e.g. nodes of two different trees of the same text.
 */
export function sameNode(node1: Node | undefined | null, node2: Node | undefined | null): boolean {
  if (!node1 || !node2) return !node1 && !node2;
  return (
    node1.kindId() === node2.kindId() &&
    node1.startByte() === node2.startByte() &&
    node1.endByte() === node2.endByte()
  );
}

/** All children of the node, named and anonymous. */
export function children(node: Node): Node[] {
  return Array.from({ length: node.childCount() }, (_, i) => node.child(i)!);
}

/** Named children of the node. */
export function namedChildren(node: Node): Node[] {
  return Array.from({ length: node.namedChildCount() }, (_, i) => node.namedChild(i)!);
}

/**
 * Last named child of the node, `null` when it has none.
 */
export function lastNamedChild(node: Node): Node | null {
  const count = node.namedChildCount();
  return count > 0 ? node.namedChild(count - 1) : null;
}

/** Next named sibling of the node, `null` when there is none. */
export function nextNamedSibling(node: Node): Node | null {
  return namedSibling(node, 1 /* step */);
}

/** Previous named sibling of the node, `null` when there is none. */
export function previousNamedSibling(node: Node): Node | null {
  return namedSibling(node, -1 /* step */);
}

/**
 * Whether the nodes and their descendants match in kind, byte range, position and child count.
 */
export function sameSubtree(node: Node, other: Node): boolean {
  const count = node.childCount();
  if (
    node.kindId() !== other.kindId() ||
    node.startByte() !== other.startByte() ||
    node.endByte() !== other.endByte() ||
    count !== other.childCount() ||
    !samePoint(node.startPosition(), other.startPosition()) ||
    !samePoint(node.endPosition(), other.endPosition())
  )
    return false;
  for (let i = 0; i < count; i++) if (!sameSubtree(node.child(i)!, other.child(i)!)) return false;
  return true;
}

/**
 * Convert a change of a text to the edit of a syntax tree of that text, in UTF-8 bytes.
 *
 * NOTE: this function must be called before the change is applied to the index, since it converts
 * offsets of the text before the change.
 */
export function inputEdit(index: OffsetIndex, change: DocumentChange): InputEdit {
  const { range, rangeOffset, rangeLength, text } = change;
  const startByte = index.toUtf8(rangeOffset);
  const oldEndByte = index.toUtf8(rangeOffset + rangeLength);
  // a column is the byte offset of the point minus that of the start of its line
  const startColumn = startByte - index.toUtf8(rangeOffset - range.start.character);
  const oldEndColumn = oldEndByte - index.toUtf8(rangeOffset + rangeLength - range.end.character);
  const textBytes = Buffer.byteLength(text);
  const lastNewline = text.lastIndexOf("\n");
  let newlines = 0;
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) newlines++;
  return {
    startByte,
    oldEndByte,
    newEndByte: startByte + textBytes,
    startPosition: { row: range.start.line, column: startColumn },
    oldEndPosition: { row: range.end.line, column: oldEndColumn },
    newEndPosition:
      lastNewline === -1
        ? { row: range.start.line, column: startColumn + textBytes }
        : {
            row: range.start.line + newlines,
            column: Buffer.byteLength(text.slice(lastNewline + 1)),
          },
  };
}

/**
 * Language of the pack, loaded once and shared by all parses with it.
 */
export class Language {
  private parser?: Parser;
  private error?: Error;

  private constructor(readonly name: string) {}

  /**
   * Get the language of the given name, creating it on first use.
   */
  static get(name: string): Language {
    let language = languages.get(name);
    if (!language) {
      language = new Language(name);
      languages.set(name, language);
    }
    return language;
  }

  /** Whether the language is loaded, which {@link parse} requires. */
  get loaded() {
    return this.parser !== undefined;
  }

  /** Error of the failed load, after which {@link load} rethrows it without trying again. */
  get loadError() {
    return this.error;
  }

  /**
   * Load the language, downloading it into the cache when it is not there yet.
   */
  load() {
    if (this.parser) return;
    if (this.error) throw this.error;
    const start = Date.now();
    try {
      // OPTIMIZE: the download blocks the thread, run it in a worker thread
      this.parser = getParser(this.name);
    } catch (err) {
      this.error = new Error(`Loading tree-sitter language "${this.name}" failed`, {
        cause: err,
      });
      throw this.error;
    }
    logger.debug(`Loading language "${this.name}" took ${(Date.now() - start) / 1000} seconds`);
  }

  /**
   * Parse the text, reusing the unchanged parts of the old tree if any, and fail on timeout.
   */
  @perfTimerifyMethod
  parse(text: string, options?: { timeoutMillis?: number; oldTree?: Tree }): Tree {
    assert(this.parser !== undefined, `Language "${this.name}" not loaded yet`);
    const timeoutMs = options?.timeoutMillis ?? DEFAULT_PARSE_TIMEOUT_MS;
    this.parser.setParseTimeoutMs(timeoutMs);
    const start = performance.now();
    const tree = options?.oldTree
      ? this.parser.parseIncremental(text, options.oldTree)
      : this.parser.parse(text);
    if (tree === null) {
      // a cancelled parse is resumed by the next one unless the parser is reset
      this.parser.reset();
      // an old tree of another language also gives no tree, without waiting for the timeout
      if (performance.now() - start >= timeoutMs) throw new ParseTimeoutError(this.name, timeoutMs);
      throw new ParseError(this.name);
    }
    return tree;
  }
}

/** Thrown by {@link Language.parse} when parsing returns no tree before the timeout. */
export class ParseError extends LoggableError {
  constructor(language: string) {
    super(`Tree-sitter parsing with language "${language}" returned no tree`);
  }
}

/** Thrown by {@link Language.parse} when parsing takes longer than the timeout. */
export class ParseTimeoutError extends LoggableError {
  constructor(language: string, timeoutMs: number) {
    super(`Tree-sitter parsing with language "${language}" timed out after ${timeoutMs} ms`);
  }
}

// PRIVATE

const logger = new ModuleLogger();

const languages = new Map<string, Language>();

/** Whether the two points have the same row and column. */
function samePoint(point: Point, other: Point): boolean {
  return point.row === other.row && point.column === other.column;
}

/**
 * Find the next named sibling of the node in the given direction among its parent's children.
 */
function namedSibling(node: Node, step: 1 | -1): Node | null {
  const parent = node.parent();
  if (!parent) return null;
  const count = parent.childCount();
  let index = 0;
  while (index < count && !sameNode(parent.child(index), node)) ++index;
  if (index === count) return null;
  for (let i = index + step; i >= 0 && i < count; i += step) {
    const sibling = parent.child(i)!;
    if (sibling.isNamed()) return sibling;
  }
  return null;
}
