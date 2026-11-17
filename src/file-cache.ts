/**
 * @file File-based implementation of {@link KVCache}, with one file per key.
 *
 *   A record's data is the file's content and its time is the file's mtime, so timestamps are kept to
 *   the filesystem's precision only. Keys must be file names.
 */

import { mapAsync } from "@sergei-dyshel/typescript/array";
import { assert } from "@sergei-dyshel/typescript/error";
import type { Abortable } from "node:events";
import { open, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { isErrnoException } from "./lib/error";
import { writeFileAtomic } from "./lib/filesystem";
import { KVCache } from "./lib/kv-cache";
import { isValidFileName } from "./lib/path";

export interface WriteOptions extends KVCache.WriteOptions, Abortable {}

/**
 * File-based implementation of {@link KVCache}, with one file per key.
 *
 * NOTE: create the directory before using the cache. While it is missing, `read` reports a missing
 * key and `has` returns `false`, so the problem shows up only when `write` or `keys` fails.
 */
export class FileCache implements KVCache {
  constructor(readonly directory: string) {}

  async read(key: string, options?: Abortable): Promise<KVCache.Entry> {
    const path = this.keyPath(key);
    try {
      await using file = await open(path, "r");
      const [data, stat] = await Promise.all([file.readFile(options), file.stat()]);
      return { data, time: new Date(stat.mtimeMs) };
    } catch (err) {
      if (isErrnoException(err) && err.code === "ENOENT")
        throw new KVCache.KeyDoesNotExistError(`Key does not exist: ${key}`, { cause: err });
      throw new KVCache.ReadError(`Failed to read: ${path}`, { cause: err });
    }
  }

  async write(key: string, data: Uint8Array, options?: WriteOptions) {
    const path = this.keyPath(key);
    try {
      await writeFileAtomic(path, data, { mtime: options?.time, signal: options?.signal });
    } catch (err) {
      throw new KVCache.WriteError(`Failed to write: ${path}`, { cause: err });
    }
  }

  async delete(key: string) {
    const path = this.keyPath(key);
    try {
      await rm(path);
      return true;
    } catch (err) {
      if (isErrnoException(err) && err.code === "ENOENT") return false;
      throw new KVCache.WriteError(`Failed to delete: ${path}`, { cause: err });
    }
  }

  async has(key: string) {
    const path = this.keyPath(key);
    try {
      return (await stat(path)).isFile();
    } catch (err) {
      if (isErrnoException(err) && err.code === "ENOENT") return false;
      throw new KVCache.ReadError(`Failed to stat: ${path}`, { cause: err });
    }
  }

  async keys() {
    // NOTE: the temporary file of a write in progress, or of a process killed in the middle of one,
    // is listed too, as its key followed by `.tmp.` and 8 random characters
    try {
      const entries = await readdir(this.directory, { withFileTypes: true });
      return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
    } catch (err) {
      throw new KVCache.ReadError(`Failed to list: ${this.directory}`, { cause: err });
    }
  }

  async clear(before?: Date) {
    try {
      const entries = await readdir(this.directory, { withFileTypes: true });
      const removed = await mapAsync(
        entries.filter((entry) => entry.isFile()),
        async (entry) => {
          const path = join(this.directory, entry.name);
          try {
            if (before !== undefined && (await stat(path)).mtimeMs >= before.getTime())
              return false;
            await rm(path);
            return true;
          } catch (err) {
            // another process may have removed the file meanwhile
            if (isErrnoException(err) && err.code === "ENOENT") return false;
            throw err;
          }
        },
      );
      return removed.filter(Boolean).length;
    } catch (err) {
      throw new KVCache.WriteError(`Failed to clear: ${this.directory}`, { cause: err });
    }
  }

  /**
   * Check that a key is a file name and return the path of the file holding its record.
   */
  private keyPath(key: string) {
    assert(isValidFileName(key), `Key is not a file name: ${key}`);
    return join(this.directory, key);
  }
}
