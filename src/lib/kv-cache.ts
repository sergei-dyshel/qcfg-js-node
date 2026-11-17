/**
 * @file Interface of a key-value cache with a timestamp per record, shared by its backends.
 *
 *   Keys are strings, data is binary, and every record carries a `Date`. Converting other data, such
 *   as text, to bytes and back is up to the caller. A backend may be asynchronous (one file per
 *   key) or synchronous (a SQLite table), so the methods return `Awaitable` values and a caller
 *   typed on the interface awaits them. The file backend accepts only keys that are file names.
 */

import { LoggableError } from "@sergei-dyshel/typescript/error";
import type { Awaitable } from "@sergei-dyshel/typescript/types";

/**
 * Key-value cache of binary data, with a timestamp per record.
 *
 * NOTE: await every method's result when calling through this interface. A backend may return a
 * promise, which is always truthy in a condition, and lint does not flag the missing `await`.
 */
export interface KVCache {
  /** Read the record of a key, or throw {@link KVCache.KeyDoesNotExistError} if missing. */
  read(key: string): Awaitable<KVCache.Entry>;

  /** Insert or replace the record of a key, stamped with `time` or else the current time. */
  write(key: string, data: Uint8Array, options?: KVCache.WriteOptions): Awaitable<void>;

  /** Delete the record of a key and return whether it existed. */
  delete(key: string): Awaitable<boolean>;

  /** Return whether the key has a record. */
  has(key: string): Awaitable<boolean>;

  /** List the keys of all records. */
  keys(): Awaitable<string[]>;

  /** Remove the records stamped before `before`, or all of them, and return how many. */
  clear(before?: Date): Awaitable<number>;
}

export namespace KVCache {
  export interface WriteOptions {
    /**
     * Timestamp to store with the record instead of the current time.
     *
     * NOTE: pass a valid date. The file backend stores an invalid one as the current time, and the
     * SQLite backend fails the write.
     */
    time?: Date;
  }

  export interface Entry<D = Uint8Array> {
    data: D;
    time: Date;
  }

  export class Error extends LoggableError {}

  export class ReadError extends Error {}

  export class WriteError extends Error {}

  export class KeyDoesNotExistError extends ReadError {}
}
