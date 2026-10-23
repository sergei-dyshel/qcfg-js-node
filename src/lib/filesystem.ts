import type { DisposableLike } from "@sergei-dyshel/typescript";
import { parseJsonc, type ParseJsoncOptions } from "@sergei-dyshel/typescript";
import { normalizeArray } from "@sergei-dyshel/typescript/array";
import type { Arrayable, Awaitable } from "@sergei-dyshel/typescript/types";
import { type ChokidarOptions, type FSWatcher, watch } from "chokidar";
import type { EventName } from "chokidar/handler.js";
import { emptyDir, move, pathExists } from "fs-extra";
import glob from "glob";
import { minimatch, type MinimatchOptions } from "minimatch";
import * as fs from "node:fs";
import {
  constants,
  lstat,
  mkdir,
  open,
  readFile,
  rename,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { dirname } from "node:path";
import { promisify } from "node:util";
import { abortSignalContext } from "./abort-signal";
import { randomAlphaNumChars } from "./random";

export { emptyDir, pathExists as exists, move };

export const globSync = glob.sync;

export const globAsync: (pattern: string, options?: glob.IOptions) => Promise<string[]> =
  promisify(glob);

/** Test a filename against a glob pattern. */
export function fileMatch(filename: string, pattern: string, options?: MinimatchOptions): boolean {
  return minimatch(filename, pattern, options);
}

export function isDirectorySync(path: string) {
  try {
    const stat = fs.statSync(path);
    return stat.isDirectory();
  } catch (err) {
    const errno = err as NodeJS.ErrnoException;
    if (errno.code === "ENOENT") return false;
    throw err;
  }
}

export async function isDirectory(path: string) {
  try {
    const stat = await fs.promises.stat(path);
    return stat.isDirectory();
  } catch (err) {
    const errno = err as NodeJS.ErrnoException;
    if (errno.code === "ENOENT") return false;
    throw err;
  }
}

export async function isFile(path: string) {
  try {
    const stat = await fs.promises.stat(path);
    return stat.isFile();
  } catch (err) {
    const errno = err as NodeJS.ErrnoException;
    if (errno.code === "ENOENT") return false;
    throw err;
  }
}

export function isFileSync(path: string) {
  try {
    const stat = fs.statSync(path);
    return stat.isFile();
  } catch (err) {
    const errno = err as NodeJS.ErrnoException;
    if (errno.code === "ENOENT") return false;
    throw err;
  }
}

/**
 * Write file atomically, by first writing to temprary file and then renaming it (atomically)
 */
export async function writeFileAtomic(
  path: string,
  data: string | Uint8Array,
  options?: {
    mtime?: Date;
  },
) {
  const tempPath = path + ".tmp." + randomAlphaNumChars(8);
  try {
    const file = await open(
      tempPath,
      constants.O_EXCL | constants.O_CREAT | constants.O_WRONLY | constants.O_TRUNC,
    );
    try {
      await file.writeFile(data, { signal: abortSignalContext.get() });
      await file.sync();
      if (options?.mtime) {
        await file.utimes(options.mtime, options.mtime);
      }
    } finally {
      await file.close();
    }
    await rename(tempPath, path);
  } finally {
    await rm(tempPath, { force: true });
  }
}

/** Size of the file in bytes. */
export async function fileSize(path: string) {
  return (await stat(path)).size;
}

export async function isSymbolicLink(path: string) {
  try {
    const stat = await lstat(path);
    return stat.isSymbolicLink();
  } catch (err) {
    const errno = err as NodeJS.ErrnoException;
    if (errno.code === "ENOENT") return false;
    throw err;
  }
}

export async function readJson<T>(path: string) {
  return JSON.parse(await readFile(path, "utf-8")) as T;
}

/** Read a file and parse it as JSON-with-comments (JSONC). */
export async function readJsonc<T>(path: string, options?: ParseJsoncOptions) {
  return parseJsonc(await readFile(path, "utf-8"), options) as T;
}

export async function writeJson(
  path: string,
  data: unknown,
  options?: {
    makeParentDir?: boolean;
    atomic?: boolean;
    indent?: boolean;
  },
) {
  const json = JSON.stringify(data, undefined, options?.indent ? 2 : undefined);
  if (options?.makeParentDir) {
    await makeFileParentDir(path);
  }
  if (options?.atomic) {
    await writeFileAtomic(path, json);
  } else {
    await writeFile(path, json);
  }
}

/**
 * Create file's parent directory (recursive).
 *
 * Useful to do before writing to a new file.
 */
export async function makeFileParentDir(filePath: string) {
  const dir = dirname(filePath);
  if (!(await isDirectory(dir))) {
    await mkdir(dir, { recursive: true });
  }
}

export async function touchFile(path: string) {
  await using _ = await open(path, "w");
}

export class FileWatcher implements DisposableLike {
  readonly watcher: FSWatcher;

  /**
   * Initalize watcher.
   *
   * @param options See {@link https://github.com/paulmillr/chokidar} for Chokidar options.
   */
  constructor(paths?: Arrayable<string>, options?: ChokidarOptions) {
    this.watcher = watch(normalizeArray(paths), options);
  }

  add(paths: Arrayable<string>) {
    this.watcher.add(normalizeArray(paths));
  }

  onChange(callback: (path: string) => Awaitable<void>) {
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    this.watcher.on("change", callback);
  }

  onAny(callback: (event: EventName, path: string) => Awaitable<void>) {
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    this.watcher.on("all", callback);
  }

  dispose() {
    void this.watcher.close();
  }
}

/**
 * Convenience wrapper over {@link fs.watch} that supports disposal.
 *
 * Tries to watch the path and not the corresponding inode.
 */
export class PathWatcher implements DisposableLike {
  private watcher!: fs.FSWatcher;

  constructor(
    private readonly path: string,
    private readonly callback: fs.WatchListener<string>,
    private readonly options?: fs.WatchOptionsWithStringEncoding,
  ) {
    this.watcher = fs.watch(this.path, this.options, this.cb.bind(this));
  }

  dispose() {
    this.watcher.close();
  }

  private cb(event: fs.WatchEventType, path: string | null) {
    this.callback(event, path);
    // see: https://nodejs.org/docs/latest/api/fs.html#caveats
    // if any path got renamed we do should stop monitoring its inode
    this.watcher.close();
    this.watcher = fs.watch(this.path, this.options, this.cb.bind(this));
  }
}

export function rimraf(path: string) {
  return rm(path, { force: true, recursive: true });
}

/**
 * Create a symlink to `target` at `path`, replacing whatever is there.
 *
 * Not atomic: the old entry is removed first, so if creating the new symlink fails `path` is left
 * missing rather than pointing at the previous target.
 */
export async function replaceSymlink(target: string, path: string) {
  await rm(path, { force: true });
  await symlink(target, path);
}

/** Default polling interval for {@link waitUntilDeleted} and {@link waitUntilExists}. */
const WAIT_POLL_INTERVAL_MS = 5000;

/**
 * Poll until the given file/directory disappears.
 */
export async function waitUntilDeleted(path: string, intervalMs = WAIT_POLL_INTERVAL_MS) {
  // REFACTOR: rewrite using asyncWait
  while (await pathExists(path)) await abortSignalContext.setTimeoutPromise(intervalMs);
}

/**
 * Poll until the given file/directory appears.
 */
export async function waitUntilExists(path: string, intervalMs = WAIT_POLL_INTERVAL_MS) {
  // REFACTOR: rewrite using asyncWait
  while (!(await pathExists(path))) await abortSignalContext.setTimeoutPromise(intervalMs);
}

/**
 * Sort paths by modification time (oldest first).
 */
export async function sortByMtime(paths: string[]) {
  const withMtime = await Promise.all(
    paths.map(async (path) => ({ path, mtime: (await stat(path)).mtimeMs })),
  );
  return withMtime.sort((a, b) => a.mtime - b.mtime).map((entry) => entry.path);
}
