/**
 * @file JavaScript parsing into an ESTree syntax tree, with acorn.
 *
 *   Adds a walk over every node of a tree, which acorn itself leaves to a separate package.
 */

import { parse, type AnyNode } from "acorn";

export { parse, type AnyNode };

/**
 * Yield a node and every node below it, depth first.
 */
export function* walkNodes(node: AnyNode): Generator<AnyNode> {
  yield node;
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (isNode(child)) yield* walkNodes(child);
    }
  }
}

// PRIVATE

/**
 * Check whether a property value of a node is a node too, rather than a position or a regex.
 */
function isNode(value: unknown): value is AnyNode {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { type?: unknown }).type === "string"
  );
}
