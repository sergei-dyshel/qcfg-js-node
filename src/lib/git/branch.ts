/** @file `git branch` and derivatives */

import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { removePrefix } from "@sergei-dyshel/typescript/string";
import type { Arrayable } from "@sergei-dyshel/typescript/types";
import { Cmd } from "../cmdline-builder-ns";
import { logByDefault, runCommand, splitOutput, withOutErr, type RunOptions } from "./common";
import * as Config from "./config";
import type { upstreamBranch } from "./rev-parse";

/** Branch of a remote that a local branch tracks, see {@link upstream}. */
export interface Upstream {
  remote: string;

  /** Name of the branch on the remote, e.g. `mainline` for its `refs/heads/mainline`. */
  branch: string;
}

/**
 * `git branch`
 *
 * Modifying variant of the command. For listing branches use {@link branchList}.
 *
 * {@link https://git-scm.com/docs/git-branch}
 */
export async function branch(
  args: Arrayable<string>,
  options?: Cmd.Data<typeof branchSchema> & RunOptions,
) {
  return runCommand("branch", args, branchSchema, deepMerge(logByDefault, options));
}

/**
 * `git branch --list`
 *
 * Returns list of branches as string.
 *
 * See {@link branch}
 */
export async function branchList(
  options?: Cmd.Data<typeof branchListSchema> & RunOptions,
): Promise<string[]> {
  const result = await runCommand(
    "branch",
    ["--list"],
    branchListSchema,
    deepMerge(options, withOutErr),
  );
  return splitOutput(result.stdout!);
}

/**
 * `git branch --show-current`
 *
 * See {@link https://git-scm.com/docs/git-branch#Documentation/git-branch.txt---show-current}
 *
 * Returns name of current branch or `undefined` if not on branch.
 */
export async function currentBranch(options?: RunOptions) {
  const result = await runCommand("branch", ["--show-current"], {}, deepMerge(options, withOutErr));
  const out = result.stdout!;
  return out === "" ? undefined : out.trimEnd();
}

export async function commitExistsOnRemote(commit: string, options?: RunOptions): Promise<boolean> {
  const branches = await branchList({ ...options, remotes: true, contains: commit });
  return branches.length > 0;
}

/**
 * Get the branch of a remote that a local branch tracks, or `undefined` when it tracks none.
 *
 * Unlike {@link upstreamBranch}, it reads the `branch.<name>.remote` and `branch.<name>.merge`
 * configs rather than the remote-tracking branch, so it also answers for a remote branch that was
 * never fetched.
 */
export async function upstream(
  branch: string,
  options?: RunOptions,
): Promise<Upstream | undefined> {
  const remote = await Config.getCustom(`branch.${branch}.remote`, options);
  const merge = await Config.getCustom(`branch.${branch}.merge`, options);
  if (remote === undefined || merge === undefined) return undefined;
  return { remote, branch: removePrefix(merge, "refs/heads/") };
}

const branchSchema = Cmd.schema({
  /**
   * Set up <branch-name>'s tracking information so <upstream> is considered <branch-name>'s
   * upstream branch. If no <branch-name> is specified, then it defaults to the current branch.
   */
  setUpstreamTo: Cmd.string(),

  /** Be more quiet when creating or deleting a branch, suppressing non-error messages */
  quiet: Cmd.boolean(),
});

const branchListSchema = Cmd.schema({
  remotes: Cmd.boolean(),
  contains: Cmd.string(),
});
