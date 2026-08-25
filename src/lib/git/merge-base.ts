/** @file `git merge-base` and derivatives */

import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { Cmd } from "../cmdline-builder-ns";
import { runCommand, withOut, type RunOptions } from "./common";

/**
 * `git merge-base`
 *
 * This is generic version. For specific functionality, use {@link isAncestor} or {@link mergeBase}.}
 * See {@link https://git-scm.com/docs/git-merge-base}.
 */
export async function mergeBaseRaw(
  args: string[],
  options?: {
    /**
     * Check if the first <commit> is an ancestor of the second <commit>, and exit with status 0 if
     * true, or with status 1 if not. Errors are signaled by a non-zero status that is not 1.
     */
    isAncestor?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "merge-base",
    args,
    Cmd.schema({ isAncestor: Cmd.boolean() }),
    deepMerge<RunOptions>(withOut, options),
  );
}

/**
 * `git merge-base <commit1> <commit2>`
 *
 * Finds the best common ancestor(s) between two commits to use in a three-way merge.
 */
export async function mergeBase(commit1: string, commit2: string, options?: RunOptions) {
  return (await mergeBaseRaw([commit1, commit2], options)).stdout!.trimEnd();
}

/**
 * `git merge-base --is-ancestor`
 *
 * Returns if <commit1> is an ancestor of <commit2>.
 *
 * See
 * {@link https://git-scm.com/docs/git-merge-base#Documentation/git-merge-base.txt---is-ancestor}.
 */
export async function isAncestor(commit1: string, commit2: string, options?: RunOptions) {
  const result = await mergeBaseRaw(
    [commit1, commit2],
    deepMerge({ ...options, isAncestor: true }, { run: { allowedExitCodes: [0, 1] } }),
  );
  return result.exitCode === 0;
}
