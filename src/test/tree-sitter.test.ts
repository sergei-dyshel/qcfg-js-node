import { assert, assertDeepEqual } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import {
  children,
  detectLanguageFromPath,
  inputEdit,
  Language,
  lastNamedChild,
  namedChildren,
  nextNamedSibling,
  previousNamedSibling,
  sameNode,
  sameSubtree,
  type DocumentChange,
  type Node,
  type Point,
} from "../lib/tree-sitter";
import { OffsetIndex, utf8ToUtf16Offset } from "../lib/unicode";

const PYTHON_SOURCE = `def f(x):
    return x

y = f(1)
z = 2
`;

/** Python source whose emoji take 4 UTF-8 bytes and 2 UTF-16 code units each. */
const EMOJI_SOURCE = `x = "😀"
y = "😃😄"; z = 1
`;

void suite("tree-sitter", () => {
  void suite("nodes", () => {
    void test("named children", () => {
      const root = parsePython();
      assertDeepEqual(root.kind(), "module");
      assertDeepEqual(
        namedChildren(root).map((node) => node.kind()),
        ["function_definition", "assignment", "assignment"],
      );
      assertDeepEqual(lastNamedChild(root)?.startPosition(), { row: 4, column: 0 });
    });

    void test("named siblings", () => {
      const [first, second, third] = namedChildren(parsePython());
      assert(sameNode(nextNamedSibling(first), second), "next sibling of first statement");
      assert(sameNode(previousNamedSibling(third), second), "previous sibling of last statement");
      assert(nextNamedSibling(third) === null, "last statement has no next sibling");
      assert(previousNamedSibling(first) === null, "first statement has no previous sibling");
    });

    void test("named sibling of anonymous node", () => {
      // the arguments of `f(1)` are "(", "1" and ")"
      const assignment = parsePython().namedChild(1)!;
      const args = assignment.childByFieldName("right")!.childByFieldName("arguments")!;
      assertDeepEqual(
        children(args).map((node) => node.isNamed()),
        [false, true, false],
      );
      assertDeepEqual(nextNamedSibling(args.child(0)!)?.kind(), "integer");
    });

    void test("same node", () => {
      const root = parsePython();
      assert(sameNode(root.namedChild(0), root.namedChild(0)), "same child fetched twice");
      assert(!sameNode(root.namedChild(0), root.namedChild(1)), "two siblings");
      assert(sameNode(null, undefined), "both absent");
      assert(!sameNode(root, null), "one absent");
    });
  });

  void suite("positions", () => {
    void test("columns count UTF-8 bytes", () => {
      const assignment = parsePython(EMOJI_SOURCE).namedChild(2)!;
      assertDeepEqual(EMOJI_SOURCE.split("\n", 2 /* limit */)[1].indexOf("z"), 12);
      assertDeepEqual(assignment.startPosition(), { row: 1, column: 16 });
    });

    void test("columns converted to string indices", () => {
      const lines = EMOJI_SOURCE.split("\n");
      // text of a node that starts and ends on the same line
      const textOf = (node: Node) => {
        const start = node.startPosition();
        const line = lines[start.row];
        return line.slice(
          utf8ToUtf16Offset(line, start.column),
          utf8ToUtf16Offset(line, node.endPosition().column),
        );
      };
      const [first, second, third] = namedChildren(parsePython(EMOJI_SOURCE));
      assertDeepEqual(textOf(first.childByFieldName("right")!), `"😀"`);
      assertDeepEqual(textOf(second.childByFieldName("right")!), `"😃😄"`);
      assertDeepEqual(textOf(third), "z = 1");
    });
  });

  void suite("incremental parsing", () => {
    void test("edited tree has the positions of the new text after the edit", () => {
      for (const replacement of [
        // insertion after an emoji on its line
        { after: "😃😄", insert: "😃" },
        // replacement from after an emoji on one line to after an emoji on the next one
        { after: "😀", remove: '"\ny = "😃', insert: '🎉"\nv = 2; w = "🎊' },
      ]) {
        const change = changeOf(EMOJI_SOURCE, replacement);
        const edit = inputEdit(new OffsetIndex(EMOJI_SOURCE), change);
        const edited = python().parse(EMOJI_SOURCE).edited(edit);
        const text = changedText(EMOJI_SOURCE, change);
        for (const node of descendants(edited.rootNode())) {
          if (node.startByte() >= edit.newEndByte)
            assertDeepEqual(node.startPosition(), pointAt(text, node.startByte()));
          if (node.endByte() >= edit.newEndByte)
            assertDeepEqual(node.endPosition(), pointAt(text, node.endByte()));
        }
        // the last statement follows the edit, which only shifts it, so a full parse has it too
        assert(
          sameSubtree(
            lastNamedChild(edited.rootNode())!,
            lastNamedChild(python().parse(text).rootNode())!,
          ),
          "edited tree has the last statement of a full parse",
        );
      }
    });

    void test("replayed changes reparse as the new text", () => {
      let text = EMOJI_SOURCE;
      let tree = python().parse(text);
      const index = new OffsetIndex(text);
      for (const replacement of [
        { after: "😀", insert: "🎉" },
        { after: "😃", remove: "😄", insert: "abc" },
        { after: "🎉", remove: '"\ny = "' },
      ]) {
        const change = changeOf(text, replacement);
        tree = tree.edited(inputEdit(index, change));
        index.applyChange(change);
        text = changedText(text, change);
      }
      assertDeepEqual(text, `x = "😀🎉😃abc"; z = 1\n`);
      const full = python().parse(text).rootNode();
      // the last statement follows all the edits, which only shift it
      assert(
        sameSubtree(lastNamedChild(tree.rootNode())!, lastNamedChild(full)!),
        "edited tree has the last statement of a full parse",
      );
      const root = python().parse(text, { oldTree: tree }).rootNode();
      assert(sameSubtree(root, full), "same tree as a full parse");
      const bytes = Buffer.from(text);
      for (const node of descendants(root)) {
        assertDeepEqual(
          text.slice(index.toUtf16(node.startByte()), index.toUtf16(node.endByte())),
          bytes.toString("utf8", node.startByte(), node.endByte()),
        );
      }
    });
  });

  void test("detect language from path", () => {
    assertDeepEqual(detectLanguageFromPath("x.py"), "python");
  });
});

// PRIVATE

/**
 * Get the Python language, downloading it on its first use on a machine.
 */
function python(): Language {
  const language = Language.get("python");
  language.load();
  return language;
}

/** Parse Python source, by default {@link PYTHON_SOURCE}. */
function parsePython(source = PYTHON_SOURCE): Node {
  return python().parse(source).rootNode();
}

/**
 * Build the change that replaces `remove`, found after the first `after` in the text, with
 * `insert`.
 */
function changeOf(
  text: string,
  replacement: { after: string; remove?: string; insert?: string },
): DocumentChange {
  const { after, remove = "", insert = "" } = replacement;
  const found = text.indexOf(after + remove);
  assert(found !== -1, `Text has no "${after + remove}"`);
  const offset = found + after.length;
  return {
    rangeOffset: offset,
    rangeLength: remove.length,
    text: insert,
    range: { start: positionAt(text, offset), end: positionAt(text, offset + remove.length) },
  };
}

/**
 * Convert the offset in the text to a line and a UTF-16 character, as VSCode reports a position.
 */
function positionAt(text: string, offset: number): { line: number; character: number } {
  const lines = text.slice(0, offset).split("\n");
  return { line: lines.length - 1, character: lines.at(-1)!.length };
}

/**
 * Return the text with the change applied.
 */
function changedText(text: string, change: DocumentChange): string {
  const { rangeOffset, rangeLength } = change;
  return text.slice(0, rangeOffset) + change.text + text.slice(rangeOffset + rangeLength);
}

/**
 * Convert the byte offset in the text to a point, with its column in UTF-8 bytes as in tree-sitter.
 */
function pointAt(text: string, byteOffset: number): Point {
  const lines = Buffer.from(text).toString("utf8", 0, byteOffset).split("\n");
  return { row: lines.length - 1, column: Buffer.byteLength(lines.at(-1)!) };
}

/**
 * Yield the node and all its descendants, in the order of the text.
 */
function* descendants(node: Node): Generator<Node> {
  yield node;
  for (const child of children(node)) yield* descendants(child);
}
