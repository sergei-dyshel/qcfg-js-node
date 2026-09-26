/**
 * @file Wrapper for the `rm` command.
 */

import { normalizeArray } from "@sergei-dyshel/typescript/array";
import type { Arrayable } from "@sergei-dyshel/typescript/types";
import { Cmd } from "../cmdline-builder-ns";
import { Subprocess } from "../subprocess-ns";

export interface RmOptions {
  /** Run under `sudo`, for trees holding files not removable by the current user. */
  sudo?: boolean;
  /** Remove directories and their contents (`--recursive`). */
  recursive?: boolean;
  /** Ignore missing paths and never prompt (`--force`). */
  force?: boolean;
}

/**
 * Remove files or directories via the `rm` command.
 *
 * Exists for trees that need `sudo`; `node:fs` suffices for paths the current process owns. An
 * empty `paths` list is a no-op, so a glob result can be passed as-is.
 */
export async function rm(paths: Arrayable<string>, options?: RmOptions) {
  const pathList = normalizeArray(paths);
  if (pathList.length === 0) return;
  const args = Cmd.build(rmSchema, { recursive: options?.recursive, force: options?.force });
  const command = [...(options?.sudo ? ["sudo"] : []), "rm", ...args, ...pathList];
  await Subprocess.run(command, { check: true });
}

// PRIVATE

const rmSchema = Cmd.schema({
  recursive: Cmd.boolean(),
  force: Cmd.boolean(),
});
