/**
 * @file Parsing of source code into syntax trees with the tree-sitter language pack.
 *
 *   Wraps the tree-sitter language pack, a native addon that downloads a language into a per-user
 *   cache the first time it is used. Node positions count columns in UTF-8 bytes, and every
 *   accessor of a node returns a new object, so nodes are compared by kind and byte range rather
 *   than by reference.
 */

import { assert } from "@sergei-dyshel/typescript/error";
import type {
  Node as PackNode,
  Tree as PackTree,
  Parser,
  Point,
  ProcessConfig,
} from "@xberg-io/tree-sitter-language-pack";
import pack from "@xberg-io/tree-sitter-language-pack";
import { ModuleLogger } from "./logging";
import { perfTimerify, perfTimerifyMethod } from "./performance";

const DEFAULT_PARSE_TIMEOUT_MS = 5000;

export type { Point, ProcessConfig };
export type Node = PackNode;
export type Tree = PackTree;

export const Node = pack.Node;
export const Tree = pack.Tree;
export const {
  cacheDir,
  cleanCache,
  detectLanguageFromPath,
  download,
  downloadAll,
  downloadedLanguages,
  manifestLanguages,
} = pack;
/** Parse the source and extract the file intelligence the config asks for, e.g. its imports. */
export const processSource = perfTimerify(function processSource(
  source: string,
  config?: ProcessConfig,
) {
  return pack.process(source, config);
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
      this.parser = pack.getParser(this.name);
    } catch (err) {
      this.error = new Error(`Loading tree-sitter language "${this.name}" failed`, {
        cause: err,
      });
      throw this.error;
    }
    logger.debug(`Loading language "${this.name}" took ${(Date.now() - start) / 1000} seconds`);
  }

  /**
   * Parse the text into a syntax tree, failing when parsing takes longer than the timeout.
   */
  @perfTimerifyMethod
  parse(text: string, options?: { timeoutMillis?: number }): Tree {
    assert(this.parser !== undefined, `Language "${this.name}" not loaded yet`);
    const timeoutMs = options?.timeoutMillis ?? DEFAULT_PARSE_TIMEOUT_MS;
    this.parser.setParseTimeoutMs(timeoutMs);
    const tree = this.parser.parse(text);
    if (tree === null) {
      // a cancelled parse is resumed by the next one unless the parser is reset
      this.parser.reset();
      throw new Error(`Tree-sitter parsing timed out after ${timeoutMs} ms`);
    }
    return tree;
  }
}

// PRIVATE

const logger = new ModuleLogger();

const languages = new Map<string, Language>();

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
