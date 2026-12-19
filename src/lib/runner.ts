/**
 * @file Runner - generic abstractions for executing a command.
 *
 *   Defines the universal "command + options + result" shape shared by every concrete runner.
 *   Concrete implementations live in their own files (e.g. `subprocess.ts` for local processes) and
 *   depend on this module — never the other way around.
 */

import { assert, causedByReason } from "@sergei-dyshel/typescript/error";
import { abortSignalContext, anyAbortSignal, type AbortSignalContext } from "./abort-signal";
import { LogLevel, RootLogger, type Logger } from "./logging";
import { shlex } from "./shlex";

const DEFAULT_LOG_PREFIX = "+ ";
const DEFAULT_LOG_LEVEL = LogLevel.DEBUG;

/**
 * Command line to execute.
 *
 * Either a single string (one command line) or an argv array (executable + args). Whether it runs
 * through a shell is controlled by {@link RunOptions.shell}.
 */
export type Command = string | string[];

export interface RunLogOptions {
  /** Logging occurs only if this flag is set */
  shouldLog?: boolean;

  /** Logger to use, if not defined use root logger */
  logger?: Logger;

  /** Log level, by default {@link DEFAULT_LOG_LEVEL} */
  logLevel?: LogLevel;

  /** Prefix to prepend to logged command line, by default {@link DEFAULT_LOG_PREFIX} */
  prefix?: string;
}

export interface RunCheckOptions {
  /**
   * Exit codes that count as success.
   *
   * Defaults to `[0]`. When the process exits with a code outside this list,
   * {@link RunResult.checkFails} returns true.
   */
  allowedExitCodes?: number[];
  /** Raise error if process exits with non-allowed exit code */
  check?: boolean;
}

/**
 * Universal options for running a command, regardless of where it runs.
 *
 * Covers every concrete runner, such as a local subprocess. Each of them is expected to honor these
 * fields and add its own options.
 */
export interface RunOptions extends RunCheckOptions {
  /** Working directory in which to run the command. */
  cwd?: string;

  /** Environment variables to pass to the command. */
  env?: NodeJS.ProcessEnv;

  /** Run the command through a shell. `string` selects a specific shell binary. */
  shell?: boolean | string;

  /**
   * Abort the running command when this signal is raised.
   *
   * Pass `null` (not `undefined`) to opt out of any ambient signal that the concrete runner would
   * otherwise inherit (e.g. the subprocess runner's {@link AbortSignalContext} signal). Opting out
   * only stops the abort signal from being forwarded; the terminal's own Ctrl-C still reaches a
   * child in the parent's process group directly — use `detached: true` as well when the parent
   * must be the only one to react to it.
   */
  signal?: AbortSignal | null;

  /** Options for logging the command line before it runs. */
  log?: RunLogOptions;
}

/**
 * Base class for results of running a command.
 *
 * Holds the exit-code-checking logic shared between concrete result types (e.g.
 * `Subprocess.RunResult` and remote/SSH/task variants). Subclasses provide the
 * implementation-specific data (such as stdout/stderr capture and signal handling).
 */
export abstract class RunResult {
  constructor(
    public readonly command: Command,
    public readonly options: RunOptions | undefined,
  ) {}

  /** Process exit code, or `null` if the process has not exited or terminated abnormally. */
  abstract get exitCode(): number | null;

  /**
   * Captured stdout as a string.
   *
   * Concrete runners that capture stdout return its decoded contents; runners that do not capture
   * stdout (e.g. VSCode tasks) must override this getter to throw.
   */
  abstract get stdout(): string | undefined;

  /**
   * Captured stderr as a string.
   *
   * Concrete runners that capture stderr return its decoded contents; runners that do not capture
   * stderr must override this getter to throw.
   */
  abstract get stderr(): string | undefined;

  /**
   * Captured stdout as a raw `Buffer`.
   *
   * Concrete runners that capture binary stdout return it; runners that do not must override this
   * getter to throw.
   */
  abstract get stdoutBuffer(): Buffer | undefined;

  /**
   * Build an instance describing this result if check fails.
   *
   * Subclasses may override to return a richer error.
   */
  checkError() {
    return new RunError(this);
  }

  /** Whether the process exit qualifies as failure (per {@link RunOptions.check}). */
  checkFails() {
    return (
      this.exitCode !== null && !(this.options?.allowedExitCodes ?? [0]).includes(this.exitCode)
    );
  }

  /** Throw error if exit qualifies as failure, propagating an abort signal first. */
  check() {
    if (!this.checkFails()) return;
    this.options?.signal?.throwIfAborted();
    throw this.checkError();
  }
}

/**
 * Error thrown when {@link RunResult.check} detects a failed exit.
 *
 * Wraps the {@link RunResult} that produced it; subclasses (e.g. `Subprocess.RunError`) may enrich
 * the message with implementation- specific details.
 */
export class RunError extends Error {
  constructor(public readonly result: RunResult) {
    super(RunError.exitedMessage(result));
    this.name = "CheckError";
  }

  /** Build the standard "`Command 'X' exited with code Y`" message for a finished {@link RunResult}. */
  protected static exitedMessage(result: RunResult): string {
    return `Command '${joinCommand(result.command)}' exited with code ${result.exitCode}`;
  }

  /** If given error is caused by RunError, return {@link RunResult}. */
  static causeOf(err: unknown): RunResult | undefined {
    // eslint-disable-next-line unicorn/class-reference-in-static-methods -- subclasses call this through `super`, where `this` is the subclass
    return causedByReason(err, (err) => (err instanceof RunError ? err.result : undefined));
  }
}

/**
 * Abstracts running a command.
 *
 * Used by APIs like Git to allow running commands over SSH etc.
 */
export type Runner<Options = RunOptions, Result extends RunResult = RunResult> = (
  command: Command,
  options?: Options,
) => Promise<Result>;

export function joinCommand(command: Command, shell?: boolean) {
  if (shell && Array.isArray(command) && command.length > 1) {
    // Node >= v20 deprecates passing args alongside `shell: true` (DEP0190); the entire shell
    // command line must be in a single string instead.
    // See https://nodejs.org/api/deprecations.html#DEP0190
    assert(
      false,
      "joinCommand(command, shell: true) requires a single string or 1-element argv (DEP0190): " +
        `got ${command.length} elements`,
    );
  }
  return typeof command === "string" ? command : shlex.join(command);
}

/**
 * Combine a user-supplied abort signal with the ambient {@link AbortSignalContext} signal.
 *
 * `undefined` inherits the ambient signal; `null` opts out of all abort handling.
 */
export function resolveAbortSignal(
  signal: AbortSignal | null | undefined,
): AbortSignal | undefined {
  if (signal === null) return undefined;
  return anyAbortSignal(abortSignalContext.get(), signal);
}

export function logRun(command: Command, options?: RunLogOptions) {
  const logger = options?.logger ?? RootLogger.get();
  if (!options?.shouldLog) return;
  const prefix = options.prefix ?? DEFAULT_LOG_PREFIX;
  const logLevel = options.logLevel ?? DEFAULT_LOG_LEVEL;
  logger.log(logLevel, prefix + joinCommand(command));
}
