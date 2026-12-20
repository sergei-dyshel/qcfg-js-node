/**
 * @file
 *
 *   Helper utilities for dealing with NodeJS streams.
 */

import type { FileHandle } from "node:fs/promises";
import { EOL } from "node:os";
import { Transform, Writable, type TransformCallback } from "node:stream";
import { pipeline } from "node:stream/promises";
import { StringDecoder } from "node:string_decoder";
import { abortSignalContext } from "./abort-signal";
import { addMaxListeners } from "./misc";

export async function concatenateStreams(
  readables: Iterable<NodeJS.ReadableStream>,
  writable: NodeJS.WritableStream,
): Promise<void> {
  for (const readable of readables) {
    // each `pipeline` calls add listeners to writable stream
    addMaxListeners(writable, 2);
    await pipeline(readable, writable, { signal: abortSignalContext.get(), end: false });
  }
}

export function writeStream(stream: NodeJS.WritableStream, buffer: Uint8Array | string) {
  return new Promise<void>((resolve, reject) => {
    stream.write(buffer, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

export function endStream(stream: NodeJS.WritableStream) {
  return new Promise<void>((resolve, _) => {
    stream.end(() => resolve());
  });
}

/**
 * Split the text of the stream at the delimiter, yielding each piece as soon as it is complete.
 *
 * Buffer chunks are decoded as UTF-8. The text after the last delimiter is the last piece, unless
 * it is empty.
 *
 * REFACTOR: can be moved to iterator.ts
 */
export async function* splitStream(
  stream: AsyncIterable<string | Uint8Array>,
  delimiter: string,
): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of stream) {
    const text = typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
    const pieces = (rest + text).split(delimiter);
    rest = pieces.pop()!;
    yield* pieces;
  }
  rest += decoder.decode();
  if (rest !== "") yield rest;
}

export type LineTransformFunc = (line: string) => string;

/**
 * {@link Transform} stream that translates each whole line (ending with newline) with given
 * function.
 */
export class LineBufferedTransform extends Transform {
  // For more implementation tips look here:
  // https://github.com/bitfasching/node-line-transform-stream/blob/master/line-transform-stream.js
  // https://www.npmjs.com/package/line-transform-stream
  // https://codingpajamas.github.io/2015/04/26/nodejs-transform-stream
  // https://stackoverflow.com/questions/44664207/transform-stream-to-prepend-string-to-each-line

  /**
   * Latest non-terminated line.
   *
   * Note the difference between `undefined` (no text) and `""` (empty line).
   */
  private buffer = "";

  /** Decoder of `Buffer` chunks, which holds back a character split between two chunks. */
  private readonly decoder = new StringDecoder("utf8");

  constructor(
    /**
     * Line transformation function.
     *
     * Accepts line without not ending with newline and should return line not ending with newline.
     */
    private readonly func?: LineTransformFunc,
    private readonly options?: {
      /**
       * Add trailing newline even if last line does not end with one.
       *
       * Useful when using multiple LineBufferedTransforms piping into same stream to make sure last
       * lines are not merged together.
       */
      forceEndingEOL?: boolean;
    },
  ) {
    super();
  }

  private transformLine(line: string) {
    return this.func ? this.func(line) : line;
  }

  override _transform(
    chunk: string | Buffer,
    _: BufferEncoding,
    callback: TransformCallback,
  ): void {
    try {
      const str = typeof chunk === "string" ? chunk : this.decoder.write(chunk);
      const lines = str.split(EOL);
      lines[0] = this.buffer + lines[0];
      // there will be at least one element returned by split
      // if chunk ends with newline
      this.buffer = lines.pop()!;
      const out =
        lines.length > 0 ? lines.map((line) => this.transformLine(line)).join(EOL) + EOL : "";
      callback(null, out);
    } catch (err) {
      callback(err as Error);
    }
  }

  override _flush(callback: TransformCallback): void {
    try {
      const rest = this.buffer + this.decoder.end();
      const out =
        rest == "" ? "" : this.transformLine(rest) + (this.options?.forceEndingEOL ? EOL : "");
      callback(null, out);
    } catch (err) {
      callback(err as Error);
    }
  }
}

/**
 * Writable stream that line-buffers its input before writing to a `FileHandle`.
 *
 * Substitute for `fs.createWriteStream` when the caller already has an open `FileHandle` and wants
 * partial writes to be held until a full line is available. This avoids interleaved partial lines
 * when several writers append to the same file.
 *
 * A partial trailing line still buffered at `end()` is flushed as-is; a trailing newline is only
 * appended when constructing with `forceEndingEOL: true`.
 */
export class LineBufferedWritable extends Writable {
  private buffer = "";

  /** Decoder of `Buffer` chunks, which holds back a character split between two writes. */
  private readonly decoder = new StringDecoder("utf8");

  /**
   * Chain of pending `FileHandle` operations. Every `handle.write` / `handle.close` is queued after
   * the previous one so we never invoke a second `filehandle.write()` before the previous promise
   * settles (per the Node.js docs' "unsafe to use ... multiple times without waiting" caveat). Also
   * protects against the destruction-mid-write case where `_destroy()` could otherwise close the
   * handle out from under an in-flight write.
   */
  private pending: Promise<void> = Promise.resolve();

  constructor(
    private readonly handle: FileHandle,
    private readonly options?: {
      /**
       * Close the underlying `FileHandle` when the stream ends or is destroyed. Defaults to
       * `false`.
       */
      closeHandle?: boolean;
      /**
       * Add trailing newline to the tail buffer at `end()` even if the input did not end with one.
       *
       * Useful when multiple writers append to the same file to make sure their last lines are not
       * merged together. Off by default.
       */
      forceEndingEOL?: boolean;
    },
  ) {
    super({ decodeStrings: false });
  }

  override _write(
    chunk: string | Buffer,
    _encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ): void {
    // the encoding of a `Buffer` chunk is "buffer", which `Buffer.toString` rejects
    const str = typeof chunk === "string" ? chunk : this.decoder.write(chunk);
    const lines = str.split("\n");
    lines[0] = this.buffer + lines[0];
    // `split` guarantees at least one element; the last one is the new partial line.
    this.buffer = lines.pop()!;
    if (lines.length === 0) {
      callback();
      return;
    }
    // eslint-disable-next-line unicorn/prefer-then-catch -- do not call the callback twice
    this.enqueue(() => this.handle.write(lines.join("\n") + "\n").then(() => {})).then(
      () => callback(),
      (err: unknown) => callback(err as Error),
    );
  }

  override _final(callback: (error?: Error | null) => void): void {
    const pending = this.buffer + this.decoder.end();
    this.buffer = "";
    const done = (err?: Error | null) => {
      if (err) {
        callback(err);
        return;
      }
      this.finish(callback);
    };
    if (pending === "") {
      done();
      return;
    }
    const payload = this.options?.forceEndingEOL ? pending + "\n" : pending;
    // eslint-disable-next-line unicorn/prefer-then-catch -- do not call the callback twice
    this.enqueue(() => this.handle.write(payload).then(() => {})).then(
      () => done(),
      (err: unknown) => done(err as Error),
    );
  }

  override _destroy(error: Error | null, callback: (error?: Error | null) => void): void {
    this.finish((closeErr) => callback(error ?? closeErr ?? null));
  }

  private finish(callback: (error?: Error | null) => void): void {
    if (this.options?.closeHandle !== true) {
      // Still wait for pending writes to settle so we don't leave an in-flight handle.write()
      // dangling past stream end.
      // eslint-disable-next-line unicorn/prefer-then-catch -- do not call the callback twice
      this.pending.then(
        () => callback(),
        (err: unknown) => callback(err as Error),
      );
      return;
    }
    // eslint-disable-next-line unicorn/prefer-then-catch -- do not call the callback twice
    this.enqueue(() => this.handle.close()).then(
      () => callback(),
      (err: unknown) => callback(err as Error),
    );
  }

  /** Queue a `FileHandle` operation after all previously-queued ones. */
  private enqueue(op: () => Promise<void>): Promise<void> {
    const next = this.pending.then(op);
    // Swallow rejection on the shared chain so a failing op doesn't poison later awaits;
    // callers of `enqueue` still see the rejection via the returned promise.
    this.pending = next.catch(() => {});
    return next;
  }
}
