/**
 * @file Wrapper for the `rg` (ripgrep) file search command.
 */

import { normalizeArray } from "@sergei-dyshel/typescript/array";
import type { Arrayable } from "@sergei-dyshel/typescript/types";
import { PassThrough } from "node:stream";
import { Cmd } from "../cmdline-builder-ns";
import { splitStream } from "../stream";
import { Subprocess } from "../subprocess-ns";

/**
 * Options of {@link rgFiles}.
 *
 * NOTE: name each field but `cwd` after the ripgrep long option it sets, in camel case, since
 * `Cmd.build` derives the option from the field name.
 */
export interface RipgrepFilesOptions {
  /** Directory to run in, which a relative path is resolved against and printed relative to. */
  cwd?: string;

  /** Include hidden files and directories (`--hidden`). */
  hidden?: boolean;

  /** Include the files that ignore files such as `.gitignore` exclude (`--no-ignore`). */
  noIgnore?: boolean;

  /** Follow symbolic links (`--follow`). */
  follow?: boolean;

  /** Include only the files matching the glob, or exclude them with a leading `!` (`--glob`). */
  glob?: string[];

  /** Include only files of these types, as `rg --type-list` names them (`--type`). */
  type?: string[];

  /** Descend at most this many directories (`--max-depth`). */
  maxDepth?: number;
}

/**
 * List the files under the paths, the current directory when none, as `rg --files` finds them.
 *
 * Yields each file as ripgrep prints it, so a consumer can start on the first files while the
 * listing goes on. A path is prefixed with the path argument it was found under, as ripgrep prints
 * it. Stopping the iteration early kills ripgrep. An error of ripgrep, such as an unreadable
 * directory, is thrown once the listing ends, after ripgrep has printed its message to stderr.
 */
export async function* rgFiles(
  paths?: Arrayable<string>,
  options?: RipgrepFilesOptions,
): AsyncGenerator<string> {
  const args = Cmd.build(rgSchema, options);
  const command = ["rg", "--files", "--null", ...args, "--", ...normalizeArray(paths)];
  const output = new PassThrough();
  // ripgrep exits with 1 when it finds no file
  const run = Subprocess.run(command, {
    cwd: options?.cwd,
    stdout: output,
    check: true,
    allowedExitCodes: [0, 1],
  });
  /**
   * The child's stdout is piped into the stream without ending it, and the `exit` event the run
   * finishes on can precede the last chunk, so the stream is ended once the child has closed its
   * stdio streams.
   */
  run.child.once("close", () => output.end());
  /**
   * The run can reject while the generator is suspended at a `yield`, several event loop turns
   * before the `await` below receives the error, which would count as an unhandled rejection
   * without a handler attached here.
   */
  run.catch(() => undefined);
  try {
    yield* splitStream(output, "\0");
    await run;
  } finally {
    /**
     * A consumer that stops iterating early leaves ripgrep blocked writing to a pipe nobody reads,
     * and Node does not kill a child when it exits, so the process would never exit. Once ripgrep
     * has exited, this is a no-op.
     */
    run.child.kill();
  }
}

// PRIVATE

const rgSchema = Cmd.schema({
  hidden: Cmd.boolean(),
  noIgnore: Cmd.boolean(),
  follow: Cmd.boolean(),
  glob: Cmd.stringArray(),
  type: Cmd.stringArray(),
  maxDepth: Cmd.number(),
});
