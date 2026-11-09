import { assert } from "@sergei-dyshel/typescript/error";
import { Path, split } from "./path";

interface Tree<T> {
  /** Name (last segment of path) of this tree node */
  name: string;

  /** Full path to this tree node */
  path: string;

  // exactly one of these will be present
  obj?: T;
  children?: Tree<T>[];
}

function buildTrees<T>(files: [path: string, obj: T][]): Tree<T>[] {
  const trees: Tree<T>[] = [];
  for (const [path, obj] of files) {
    assert(
      !path.startsWith(Path.sep) && !path.endsWith(Path.sep),
      "Path must not start or end with separator",
    );
    addPath(trees, split(path), obj);
  }
  coalesceFolders(trees);
  return trees;
}

/** When folder has only one subfolder, join their names */
function coalesceFolders<T>(trees: Tree<T>[]) {
  for (const tree of trees) {
    if (!tree.children) continue;
    coalesceFolders(tree.children);
    if (tree.children.length === 1) {
      const child = tree.children[0];
      if (child.children) {
        tree.name = [tree.name, child.name].join(Path.sep);
        tree.path = [tree.path, child.name].join(Path.sep);
        tree.obj = child.obj;
        tree.children = child.children;
      }
    }
  }
}

function addPath<T>(trees: Tree<T>[], segments: string[], obj: T, parentPath?: string) {
  assert(segments.length > 0, `Empty path`);
  const [name, ...rest] = segments;
  const path = parentPath ? [parentPath, name].join(Path.sep) : name;
  let tree = trees.find((t) => t.name === name);
  /**
   * BUG: throws when one input path is a folder of another, such as a file `x` replaced by a folder
   * with `x/a` in a diff: `TypeError` when the file comes first, "Duplicate path" when the folder
   * does.
   */
  if (tree) {
    assert(rest.length !== 0, `Duplicate path ${path}`);
  } else {
    tree = { name, path };
    trees.push(tree);
    if (rest.length === 0) {
      tree.obj = obj;
      return;
    }
    tree.children = [];
  }
  addPath(tree.children!, rest, obj, path);
}

/**
 * Build a tree of folder and file nodes from the paths of objects, return its top-level nodes.
 *
 * Each object becomes a file, named after the last segment of its path, and the segments before it
 * become folders, shared by all files under them. A folder whose only child is a folder is merged
 * into it, under a name of several segments such as `src/lib`.
 *
 * Siblings, the top-level nodes or the children of one folder, keep the order in which they first
 * appear in `files`, a folder at the position of the first file under it. Files that are not
 * siblings may come in a different order in a depth-first walk of the tree than in `files`.
 *
 * @param files Objects that become the files of the tree.
 * @param parent Value passed to every `makeFolder` and `makeFile` call, whatever the depth of the
 *   node.
 * @param getPath Get the path of an object, which must not start or end with the path separator.
 * @param makeFolder Create a folder node from its name, its path and its child nodes.
 * @param makeFile Create a file node from its name and the object it stands for.
 */
export function buildFileTree<Folder, File, Parent, T>(
  files: T[],
  parent: Parent,
  getPath: (_: T) => string,
  // REFACTOR: parent is never used => remove
  makeFolder: (
    name: string,
    path: string,
    parent: Folder | Parent,
    children: (Folder | File)[],
  ) => Folder,
  makeFile: (name: string, obj: T, parent: Folder | Parent) => File,
): (Folder | File)[] {
  const impl = (trees: Tree<T>[], parent: Folder | Parent): (Folder | File)[] =>
    trees.map((tree) => {
      if (tree.children) {
        return makeFolder(tree.name, tree.path, parent, impl(tree.children, parent));
      }
      return makeFile(tree.name, tree.obj!, parent);
    });
  const trees = buildTrees(files.map((file) => [getPath(file), file]));
  return impl(trees, parent);
}
