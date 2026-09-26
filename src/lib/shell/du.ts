/**
 * @file Wrapper for the `du` disk-usage command.
 */

import { Cmd } from "../cmdline-builder-ns";
import { Subprocess } from "../subprocess-ns";

export interface DuOptions {
  /** Run under `sudo`, for trees holding files unreadable by the current user. */
  sudo?: boolean;
  /** Return the size formatted by `du --human-readable` (e.g. `88K`) instead of bytes. */
  humanReadable?: boolean;
}

/**
 * Total size of a file or directory tree.
 *
 * Returns the size in bytes, or the `du --human-readable` string when
 * {@link DuOptions.humanReadable} is set.
 */
export async function du(
  path: string,
  options: DuOptions & { humanReadable: true },
): Promise<string>;
export async function du(path: string, options?: DuOptions): Promise<number>;
export async function du(path: string, options?: DuOptions): Promise<string | number> {
  const args = Cmd.build(duSchema, {
    summarize: true,
    humanReadable: options?.humanReadable,
    bytes: !options?.humanReadable,
  });
  const command = [...(options?.sudo ? ["sudo"] : []), "du", ...args, path];
  const result = await Subprocess.run(command, { stdout: "pipe", check: true });
  const size = parseDuOutput(result.stdout!);
  return options?.humanReadable ? size : Number(size);
}

// PRIVATE

const duSchema = Cmd.schema({
  summarize: Cmd.boolean(),
  humanReadable: Cmd.boolean(),
  bytes: Cmd.boolean(),
});

/** Extract the size column from a single-line `du` output (`<size>\t<path>`). */
function parseDuOutput(output: string) {
  return output.split("\t")[0].trim();
}
