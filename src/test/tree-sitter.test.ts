import { assert, assertDeepEqual } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import {
  children,
  detectLanguageFromPath,
  Language,
  lastNamedChild,
  namedChildren,
  nextNamedSibling,
  previousNamedSibling,
  sameNode,
  type Node,
} from "../lib/tree-sitter";

const PYTHON_SOURCE = `def f(x):
    return x

y = f(1)
z = 2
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

  void test("detect language from path", () => {
    assertDeepEqual(detectLanguageFromPath("x.py"), "python");
  });
});

// PRIVATE

/**
 * Parse {@link PYTHON_SOURCE}, downloading the language on the first run on a machine.
 */
function parsePython(): Node {
  const python = Language.get("python");
  python.load();
  return python.parse(PYTHON_SOURCE).rootNode();
}
