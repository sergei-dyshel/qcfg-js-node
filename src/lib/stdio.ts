/**
 * @file Standard input/output related utilities
 *
 *   Uses {@link AsyncLocalStore} to redirect or transform stdout/stderr during an async flow.
 *
 *   `process.stdout` and `process.stderr` themselves remain unchanged, so functionality that provides
 *   deep terminal integration (e.g. widgets, progress bars, spinners) still works properly.
 */

import { Writable } from "node:stream";
import { AsyncLocalStore } from "./async-context";
import { addMaxListeners } from "./misc";
import { LineBufferedTransform, type LineTransformFunc } from "./stream";

/**
 * Pass-through to stream obtain during runtime with getter
 */
class WritableProxy extends Writable {
  constructor(private readonly getter: () => Writable) {
    super();
  }
  override _write(
    chunk: any,
    encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ): void {
    // Uncomment for debugging:
    // const str =
    //   typeof chunk === "string"
    //     ? chunk
    //     : (chunk as Buffer).toString((encoding as string) === "buffer" ? "utf8" : encoding);
    this.getter()._write(chunk, encoding, callback);
  }

  override _final(callback: (error?: Error | null) => void): void {
    this.getter()._final(callback);
  }
}

export namespace StdioContext {
  /** Standard output streams of the current async flow. */
  export interface Streams {
    readonly stdout: Writable;
    readonly stderr: Writable;
  }

  /** Current streams, or `process.stdout`/`process.stderr` when not overridden. */
  export function get(): Streams {
    return store.get();
  }

  /**
   * Run callback with its stdout/stderr replaced by given streams.
   *
   * Streams not given are inherited from the current flow.
   */
  export function run<R>(streams: Partial<Streams>, callback: () => R): R {
    return store.run({ ...store.get(), ...streams }, callback);
  }

  /**
   * Run callback with all its output to stdout/stderr transformed line by line.
   */
  export async function runWithTransform<R>(
    transform: LineTransformFunc | { stdout?: LineTransformFunc; stderr?: LineTransformFunc },
    callback: () => Promise<R>,
  ): Promise<R> {
    const funcs =
      typeof transform === "function" ? { stdout: transform, stderr: transform } : transform;
    if (funcs.stdout === undefined && funcs.stderr === undefined) return await callback();

    const current = store.get();
    // when running in multiple workers in parallel, each one adds listeners to stdout/stderr
    // adjust max listeners to avoid the warning
    addMaxListeners(current.stdout, 1);
    addMaxListeners(current.stderr, 1);

    const stdout = new LineBufferedTransform(funcs.stdout, { forceEndingEOL: true });
    stdout.pipe(current.stdout, { end: false });
    const stderr = new LineBufferedTransform(funcs.stderr, { forceEndingEOL: true });
    stderr.pipe(current.stderr, { end: false });
    try {
      // await is needed so that streams are not ended too early
      return await store.run({ stdout, stderr }, callback);
    } finally {
      stdout.end();
      stderr.end();
    }
  }

  /**
   * Like {@link runWithTransform} but prefixes each line; an empty prefix leaves the stream as is.
   */
  export async function runWithPrefix<R>(
    prefix: string | undefined | { stdout?: string; stderr?: string },
    callback: () => Promise<R>,
  ): Promise<R> {
    const prefixes = typeof prefix === "object" ? prefix : { stdout: prefix, stderr: prefix };
    const prefixFunc = (p?: string): LineTransformFunc | undefined =>
      p ? (line) => p + line : undefined;
    return await runWithTransform(
      { stdout: prefixFunc(prefixes.stdout), stderr: prefixFunc(prefixes.stderr) },
      callback,
    );
  }

  /** Dynamically translates to the current flow's stdout (see {@link get}). */
  export const stdout: Writable = new WritableProxy(() => store.get().stdout);

  /** Dynamically translates to the current flow's stderr (see {@link get}). */
  export const stderr: Writable = new WritableProxy(() => store.get().stderr);
}

// PRIVATE

const store = new AsyncLocalStore<StdioContext.Streams>({
  stdout: process.stdout,
  stderr: process.stderr,
});
