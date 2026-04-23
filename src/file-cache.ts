/**
 * @file
 *
 *   File-based key value store for arbitrary data with key being file names.
 */

import { LoggableError } from "@sergei-dyshel/typescript/error";
import type { Abortable } from "node:events";
import { open, rename } from "node:fs/promises";
import { join } from "node:path";
import { randomAlphaNumChars } from "./lib";
import { isErrnoException } from "./lib/error";

export interface ReadOptions extends Abortable {
  encoding?: BufferEncoding;
}

export interface WriteOptions extends ReadOptions {
  time?: Date;
}

export class FileCache {
  constructor(readonly directory: string) {}

  async readExt<O extends ReadOptions>(key: string, options?: O) {
    const path = join(this.directory, key);
    try {
      await using file = await open(path, "r");
      const [data, stat] = await Promise.all([file.readFile(options), file.stat()]);
      return { data: data as DataType<O>, time: new Date(stat.mtimeMs) };
    } catch (err) {
      if (isErrnoException(err) && err.code === "ENOENT")
        throw new FileCache.KeyDoesNotExistError(`Key does not exist: ${key}`, { cause: err });
      throw new FileCache.ReadError(`Failed to read: ${path}`, { cause: err });
    }
  }

  async read<O extends ReadOptions>(key: string, options?: O) {
    return (await this.readExt(key, options)).data;
  }

  async write<D extends string | Uint8Array>(key: string, data: D, options?: WriteOptionsType<D>) {
    if (data instanceof Uint8Array && options?.encoding)
      throw new FileCache.WriteError("Cannot specify encoding when writing Uint8Array");
    const path = join(this.directory, key);
    const tempPath = path + randomAlphaNumChars(8);
    try {
      await using file = await open(tempPath, "wx"); // fail if exists, though it shouldn't happen
      await file.writeFile(data, options);
      if (options?.time) await file.utimes(options.time, options.time);
      await rename(tempPath, path);
    } catch (err) {
      throw new FileCache.WriteError(`Failed to write: ${path}`, { cause: err });
    }
  }
}

export namespace FileCache {
  export class Error extends LoggableError {}

  export class ReadError extends Error {}

  export class WriteError extends Error {}

  export class KeyDoesNotExistError extends ReadError {}
}

type DataType<O extends ReadOptions> = O extends { encoding?: undefined } ? Buffer : string;

type WriteOptionsType<D extends string | Uint8Array> = D extends string
  ? WriteOptions
  : WriteOptions & { encoding?: undefined };
