/**
 * @file `git rebase` operations.
 *
 *   Besides plain `rebase` invocation, provides helpers for working with rebase instruction (todo)
 *   files and for driving interactive rebase programmatically via the adhoc editor.
 */

import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { assert } from "@sergei-dyshel/typescript/error";
import { omit } from "@sergei-dyshel/typescript/object";
import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { join, resolve } from "node:path";
import { Cmd } from "../cmdline-builder-ns";
import { exists } from "../filesystem";
import { Error, HEAD, logByDefault, pickRunOptions, runCommand, type RunOptions } from "./common";
import { Editor } from "./editor";
import * as MergeBase from "./merge-base";
import * as RevParse from "./rev-parse";

/** Options for {@link rebase}. */
export interface RebaseOptions {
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

  /**
   * Rebase all commits reachable from <branch>, instead of limiting them with an <upstream>.
   *
   * See {@link https://git-scm.com/docs/git-rebase#Documentation/git-rebase.txt---root}.
   */
  root?: boolean;

  quiet?: boolean;
  verbose?: boolean;
}

/**
 * `git rebase`
 *
 * Reapply commits on top of another base tip.
 *
 * See {@link https://git-scm.com/docs/git-rebase}.
 */
export async function rebase(args?: string | string[], options?: RebaseOptions & RunOptions) {
  return runCommand(
    "rebase",
    typeof args === "string" ? [args] : args,
    rebaseSchema,
    deepMerge(logByDefault, options),
  );
}

/**
 * Rebase command in instruction (todo) file produced by `git rebase --interactive`.
 *
 * Only commit-operating commands and `break` are supported; `exec`, `label`, `reset`, `merge` and
 * `update-ref` are not — parsing an instruction file containing them throws.
 */
export enum Command {
  PICK = "pick",
  REWORD = "reword",
  EDIT = "edit",
  SQUASH = "squash",
  FIXUP = "fixup",
  BREAK = "break",
  DROP = "drop",
}

/** Commands operating on a commit: `<command> <hash> [<title>]`. */
export type CommitCommand = Exclude<Command, Command.BREAK>;

/** Instruction of one of {@link CommitCommand} commands. */
export interface CommitInstruction {
  command: CommitCommand;
  /**
   * Commit hash.
   *
   * Usually abbreviated (length depends on `core.abbrev` git config), so match commits by hash
   * prefix rather than string equality.
   */
  hash: string;
  /**
   * Text git includes after the hash.
   *
   * By default the commit subject, but the `rebase.instructionFormat` git config may change it or
   * add extra text (e.g. author, flags like `# empty`) — do not rely on it matching the subject
   * exactly; select commits by `hash` instead.
   */
  title?: string;
}

export interface BreakInstruction {
  command: Command.BREAK;
}

/** Single instruction (line) in rebase instruction file. */
export type Instruction = CommitInstruction | BreakInstruction;

/** Function modifying rebase instructions in {@link rebaseInteractive}. */
export type InstructionsEditor = (instructions: Instruction[]) => Awaitable<Instruction[]>;

/** Function modifying single commit message in {@link rebaseInteractive}. */
export type CommitMessageEditor = (message: string) => Awaitable<string>;

/** Options specific to {@link rebaseInteractive}. */
export interface RebaseInteractiveOptions {
  /**
   * Modifies commit messages, in order of editor invocations.
   *
   * Git opens a commit message editor for each `reword`/`squash` instruction; supply one editor
   * function per expected invocation.
   */
  editCommitMessages?: CommitMessageEditor[];
}

/**
 * `git rebase --interactive` driven programmatically via adhoc editor.
 *
 * Acts as {@link rebase} but hijacks git editor invocations: the instruction file is edited by
 * `editInstructions` (parsed to {@link Instruction} array and serialized back), and subsequent
 * commit message edits are served by `editCommitMessages` in order. When `editCommitMessages` is
 * not given, only the instruction file is hijacked and commit message edits (e.g. for `reword`)
 * open the user's normal git editor.
 */
export async function rebaseInteractive(
  edit: InstructionsEditor,
  args?: string | string[],
  options?: RebaseInteractiveOptions & Omit<RebaseOptions, "interactive"> & RunOptions,
) {
  await using editor = await Editor.create();
  editor.enqueueEdit(async (text) => {
    const result = serializeInstructions(await edit(parseInstructions(text)));
    // enqueue message editors only after the instruction edit ran, so their number may be
    // computed by the instructions editor itself (see rebaseReword)
    editor.enqueueEdit(...(options?.editCommitMessages ?? []));
    return result;
  });

  // hijack commit message edits only when programmatic message editors were requested,
  // otherwise let git open the user's normal editor
  const env: NodeJS.ProcessEnv = { GIT_SEQUENCE_EDITOR: editor.script };
  if (options?.editCommitMessages) env["GIT_EDITOR"] = editor.script;
  const rebaseOptions = deepMerge<Parameters<typeof rebase>[1]>(
    { run: { env } },
    omit(options, "editCommitMessages"),
    { interactive: true },
  );
  try {
    const result = await rebase(args, rebaseOptions);
    checkEditorErrors(editor);
    return result;
  } catch (err) {
    // editor errors are usually the root cause of the rebase failure
    checkEditorErrors(editor, err /* cause */);
    throw err;
  }
}

/**
 * Interactive rebase that drops the given commit.
 *
 * Rebases the commit range `<commit>^..HEAD`, so the given commit must be an ancestor of `HEAD`
 * (and not the root commit); this is verified before rebasing.
 *
 * See {@link rebaseInteractive}.
 */
export async function rebaseDrop(
  commit: string,
  options?: Omit<RebaseOptions, "interactive"> & RunOptions,
) {
  await assertAncestorOfHead(commit, pickRunOptions(options));
  return rebaseInteractive(
    (instructions) =>
      instructions.map((instr) =>
        instr.command === Command.PICK && hashMatches(instr.hash, commit)
          ? { ...instr, command: Command.DROP }
          : instr,
      ),
    `${commit}^` /* args */,
    options,
  );
}

/**
 * Interactive rebase that rewords message of the given commit.
 *
 * Rebases the commit range `<commit>^..HEAD`, so the given commit must be an ancestor of `HEAD`
 * (and not the root commit). Returns the hash of the reworded commit.
 *
 * See {@link rebaseRewordRange}.
 */
export async function rebaseReword(
  commit: string,
  editMessage: CommitMessageEditor,
  options?: Omit<RebaseOptions, "interactive"> & RunOptions,
): Promise<string> {
  return rebaseRewordRange(`${commit}^`, commit, editMessage, options);
}

/**
 * Interactive rebase that rewords messages of all commits in range `<base>..<tip>`.
 *
 * The same message editor is applied to every commit in the range (`base` itself is excluded and
 * stays unchanged). The message text passed to the editor has git's trailing `#` comment block
 * stripped and ends with a newline, so appending text "just works". Both `base` and `tip` are
 * verified to be ancestors of `HEAD` before rebasing; commits on top of `tip` are re-picked as is.
 * Returns the new hash of `tip` after the reword.
 *
 * See {@link rebaseInteractive}.
 */
export async function rebaseRewordRange(
  base: string,
  tip: string,
  editMessage: CommitMessageEditor,
  options?: Omit<RebaseOptions, "interactive"> & RunOptions,
): Promise<string> {
  // only RunOptions apply to the helper commands (merge-base, rev-parse, continue) below
  const runOptions = pickRunOptions(options);
  // fail early on invalid input: a non-ancestor base would replay history onto an unrelated
  // commit, a non-ancestor tip would abort the rebase midway with a messier error
  await assertAncestorOfHead(base, runOptions);
  await assertAncestorOfHead(tip, runOptions);

  // `git rebase -i <base>` produces `pick` instructions for `<base>..HEAD`, oldest first, so the
  // range to reword is the instruction list prefix ending at `tip`. Each `pick` in the prefix is
  // replaced with `reword` and a `break` is inserted right after `tip`, so after rewording git
  // stops right on the new `tip` (now `HEAD`); its hash is captured with `rev-parse` and the
  // rebase is continued to completion.
  // filled by the instructions editor below, before message editors are enqueued
  const editCommitMessages: CommitMessageEditor[] = [];
  await rebaseInteractive(
    (instructions) => {
      const result: Instruction[] = [];
      let tipFound = false;
      for (const instr of instructions) {
        if (tipFound) {
          result.push(instr);
          continue;
        }
        assert(
          instr.command === Command.PICK,
          "Expected only pick instructions in reword range",
          instr,
        );
        result.push({ ...instr, command: Command.REWORD });
        editCommitMessages.push((message) => editMessage(stripTrailingComments(message)));
        if (hashMatches(instr.hash, tip)) {
          tipFound = true;
          result.push({ command: Command.BREAK });
        }
      }
      assert(tipFound, "Tip commit not found in rebase instructions", tip);
      return result;
    },
    base /* args */,
    { ...options, editCommitMessages },
  );

  const hash = await RevParse.head(runOptions);
  // remaining instructions are plain `pick`s, so no editor is needed to finish
  await rebaseDo("continue", runOptions);
  return hash;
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

/**
 * Whether a rebase is currently in progress (e.g. stopped on a conflict).
 *
 * Detects it by the presence of the rebase state directory, checking both backends (`merge` and
 * `apply`). Note that the `REBASE_HEAD` ref can not be used for this — git leaves it behind after
 * the rebase completes.
 */
export async function inProgress(options?: RunOptions) {
  // git prints the git dir relative to the directory it ran in, unless it is absolute
  const gitDir = await RevParse.gitDir(options);
  const dir = resolve(options?.cwd ?? ".", gitDir);
  return (await exists(join(dir, "rebase-merge"))) || (await exists(join(dir, "rebase-apply")));
}

// PRIVATE

/**
 * Parses instruction (todo) file produced by `git rebase --interactive` into instructions.
 *
 * Comment and empty lines are skipped. Commands may be abbreviated (e.g. `p` for `pick`, depending
 * on `rebase.abbreviateCommands` git config) - they are normalized to full {@link Command} values.
 */
function parseInstructions(text: string): Instruction[] {
  const instructions: Instruction[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const [cmd, ...rest] = trimmed.split(" ");
    // all supported commands have distinct first letters, so an abbreviated
    // command is just the full command's first letter
    const command = Object.values(Command).find((known) =>
      cmd.length === 1 ? known.startsWith(cmd) : (known as string) === cmd,
    );
    if (command === undefined)
      throw new Error.Parse(`Unknown or unsupported rebase instruction command '${cmd}'`, {
        data: [line],
      });
    if (command === Command.BREAK) {
      instructions.push({ command });
      continue;
    }
    const [hash, ...titleWords] = rest;
    Error.Parse.assert(rest.length > 0, "Missing commit hash in rebase instruction", line);
    instructions.push({
      command,
      hash,
      title: titleWords.length > 0 ? titleWords.join(" ") : undefined,
    });
  }
  return instructions;
}

/** Serializes instructions back into rebase instruction file text. */
function serializeInstructions(instructions: Instruction[]): string {
  return instructions.map((instr) => `${serializeInstruction(instr)}\n`).join("");
}

/** Serializes single instruction into rebase instruction file line. */
function serializeInstruction(instr: Instruction): string {
  if (instr.command === Command.BREAK) return instr.command;
  return [instr.command, instr.hash, instr.title].filter(Boolean).join(" ");
}

/** Asserts that given revision is an ancestor of `HEAD`. */
async function assertAncestorOfHead(commit: string, options?: RunOptions) {
  assert(
    await MergeBase.isAncestor(commit, HEAD, options),
    "Commit is not an ancestor of HEAD",
    commit,
  );
}

/**
 * Strips git's trailing `#` comment block (and trailing blank lines) from commit message text.
 *
 * The commit message editor receives the full COMMIT_EDITMSG content, which ends with a
 * `#`-commented help block. The returned text ends with a single newline.
 */
function stripTrailingComments(message: string): string {
  const lines = message.split("\n");
  while (lines.length > 0 && (lines.at(-1) === "" || lines.at(-1)!.startsWith("#"))) lines.pop();
  return [...lines, ""].join("\n");
}

/** Whether instruction hash refers to given commit; either may be abbreviated. */
function hashMatches(instructionHash: string, commit: string) {
  return instructionHash.startsWith(commit) || commit.startsWith(instructionHash);
}

const rebaseSchema = Cmd.schema({
  onto: Cmd.string(),
  interactive: Cmd.boolean(),
  autostash: Cmd.boolean(),
  root: Cmd.boolean(),
});

/**
 * Throws if adhoc editor recorded errors during rebase.
 */
function checkEditorErrors(editor: Editor, cause?: unknown) {
  if (editor.errors.length === 0) return;
  throw new Error.Other("Adhoc editor failed during interactive rebase", {
    cause: cause ?? editor.errors[0],
    data: editor.errors,
  });
}
