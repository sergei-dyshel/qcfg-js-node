import { split as splitString } from "@sergei-dyshel/typescript/string";
import { homedir } from "node:os";
import * as p from "node:path";
import which from "which";

export { which };

/**
 * Split a path at its separators, at most `maxSplit` times, see {@link splitString}.
 */
export function split(path: string, maxSplit?: number): string[] {
  return splitString(path, Path.sep, maxSplit);
}

export class Path {
  path: string;

  constructor(...paths: (string | Path)[]) {
    this.path = p.join(...paths.map((path) => Path.getString(path)));
  }

  static get sep() {
    return p.sep;
  }

  static getString(path: Path | string) {
    return path instanceof this ? path.path : path;
  }

  splitAll() {
    return this.path.split(Path.sep);
  }
}

/** Like {@link p.join} but allows first segment(s) to be undefined */
export function pathJoin(initialPath?: string, ...paths: string[]) {
  if (initialPath) {
    return p.join(initialPath, ...paths);
  }
  return p.join(...paths);
}

/** Like {@link p.resolve} but allows first segment(s) to be undefined */
export function pathResolve(initialPath?: string, ...paths: string[]) {
  if (initialPath) {
    return p.resolve(initialPath, ...paths);
  }
  return p.resolve(...paths);
}

export function stripExt(path: string) {
  const parsed = p.parse(path);
  return p.join(parsed.dir, parsed.name);
}

export function basename(path: string, stripExt = false) {
  const parsed = p.parse(path);
  return stripExt ? parsed.name : parsed.base;
}

export function absPath(path: string) {
  return p.resolve(path);
}

export function relPath(from: string, to?: string) {
  to ??= process.cwd();
  return p.relative(from, to);
}

export function isSubPath(parent: string, path: string) {
  const rel = relPath(parent, path);
  return !rel.startsWith("..") && !p.isAbsolute(rel);
}

/** Test whether a string is one path component that can name a file, so not `.` or `..`. */
export function isValidFileName(name: string) {
  // XXX: consider using sanitize-filename package for this
  return name !== "." && name !== ".." && /^[^/\0]+$/.test(name) && !name.includes(p.sep);
}

/**
 * Replace leading tilde (~) with home directory
 *
 * Taken from {@link https://github.com/sindresorhus/untildify/blob/main/index.js}
 */
export function untildify(path: string) {
  return path.replace(/^~(?=$|\/|\\)/, () => homedir());
}

/**
 * Replace home directory in path with tilde (~)
 *
 * Taken from {@link https://github.com/sindresorhus/tildify/blob/main/index.js}
 */
export function tildify(path: string) {
  const normPath = p.normalize(path) + p.sep;
  const homeDir = homedir();
  if (!normPath.startsWith(homeDir)) return normPath.slice(0, -1);
  // eslint-disable-next-line unicorn/no-unsafe-string-replacement -- the replacement is `~` and a path separator
  return normPath.replace(homeDir + p.sep, `~${p.sep}`).slice(0, -1);
}
