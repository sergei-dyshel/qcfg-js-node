/** @file `git rebase` operations */

import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import * as Cmd from "../cmdline-builder";
import { logByDefault, runCommand, type RunOptions } from "./common";

/**
 * `git rebase`
 *
 * Reapply commits on top of another base tip.
 *
 * See {@link https://git-scm.com/docs/git-rebase}.
 */
export async function rebase(
  args?: string | string[],
  options?: {
    /**
     * Starting point at which to create the new commits. If not specified, the starting point is
     * <upstream>.
     *
     * See {@link https://git-scm.com/docs/git-rebase#Documentation/git-rebase.txt---onto}.
     */
    onto?: string;

    /**
     * Make a list of the commits which are about to be rebased. Let the user edit that list before
     * rebasing.
     *
     * See {@link https://git-scm.com/docs/git-rebase#Documentation/git-rebase.txt--i}.
     */
    interactive?: boolean;

    /**
     * Automatically create a temporary stash entry before the operation begins, and apply it after
     * the operation ends.
     *
     * See {@link https://git-scm.com/docs/git-rebase#Documentation/git-rebase.txt---autostash}
     */
    autostash?: boolean;

    quiet?: boolean;
    verbose?: boolean;
  } & RunOptions,
) {
  return runCommand(
    "rebase",
    typeof args === "string" ? [args] : args,
    rebaseSchema,
    deepMerge(logByDefault, options),
  );
}

/** Actions for {@link rebaseDo}. */
export type RebaseAction = "continue" | "skip" | "abort" | "quit";

/**
 * `git rebase --continue/--skip/--abort/--quit`
 *
 * Perform a rebase action (continue after conflict resolution, skip current patch, abort, or quit).
 *
 * See {@link https://git-scm.com/docs/git-rebase#_mode_options}.
 */
export async function rebaseDo(action: RebaseAction, options?: RunOptions) {
  return runCommand("rebase", [`--${action}`], {}, deepMerge(logByDefault, options));
}

const rebaseSchema = Cmd.schema({
  onto: Cmd.string(),
  interactive: Cmd.boolean(),
  autostash: Cmd.boolean(),
});
