/**
 * @file Wrapper over {@link child_process} with interface similar to Python's subprocess.
 *
 *   Provides functions {@link run} and {@link spawn} with similiar interface to child_process's
 *   counterparts.
 *
 *   Important differences though:
 *
 *   - Automatically runs in shell if `command` is a string.
 *   - `stdin/stdout/stderr` are `inherit` by default (like in Python's `subuprocess` and unlike Node's
 *       default `pipe`)
 *   - `stdout/stderr` can be any stream, not just file/socket (piped internally)
 */

import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { assert } from "@sergei-dyshel/typescript/error";
import type {
  ChildProcess,
  CommonOptions,
  IOType,
  MessagingOptions,
  PromiseWithChild,
  SpawnSyncOptions,
  exec,
} from "node:child_process";
import * as child_process from "node:child_process";
import { ReadStream, WriteStream } from "node:fs";
import { Socket } from "node:net";
import { PassThrough, Stream, type Readable, type Writable } from "node:stream";
import * as consumers from "node:stream/consumers";
import { AsyncContext } from "./async-context";
import {
  RunError,
  RunResult,
  joinCommand,
  logRun,
  resolveAbortSignal,
  type Command,
  type RunOptions,
  type Runner,
} from "./runner";

/** Subset of {@link IOType} */
type StdioType = "pipe" | "ignore";

// PRIVATE
interface SubprocessStdioOptions {
  /** Similar to {@link SpawnSyncOptions.input}, pass this text to stdin. */
  input?: string;
  stdin?: StdioType | Readable;
  stdout?: StdioType | Writable;
  stderr?:
    | StdioType
    | Writable
    /** Redirect stderr to stdout */
    | "stdout";
}

export interface SubprocessRunOptions extends RunOptions, SubprocessStdioOptions {
  /**
   * Maximum time (in ms) the process is allowed to run before being killed. See
   * {@link CommonOptions.timeout}.
   */
  timeout?: number;

  /** Signal used to kill the process on timeout or abort. See {@link MessagingOptions.killSignal}. */
  killSignal?: NodeJS.Signals | number;

  /** Signals that are allowed as a successful termination cause. */
  allowedExitSignals?: NodeJS.Signals[];
}

/**
 * Error when spawning process.
 *
 * According to {@link https://nodejs.org/api/child_process.html#event-error} this can happen if:
 *
 * - The process could not be spawned.
 * - The process could not be killed.
 * - Sending a message to the child process failed.
 * - The child process was aborted via the signal option.
 */
export class SpawnError extends Error {
  constructor(
    public readonly command: Command,
    public readonly options: SubprocessRunOptions | undefined,
    err: unknown,
  ) {
    super("Spawning process failed", { cause: err });
  }
}

/** {@link RunError} subclass that includes the terminating signal in its message. */
export class SubprocessRunError extends RunError {
  constructor(public override readonly result: SubprocessRunResult) {
    super(result);
    this.message = result.signalCode
      ? `Command '${joinCommand(result.command)}' was killed by signal ${result.signalCode}`
      : SubprocessRunError.exitedMessage(result);
  }

  /**
   * If given error is caused by {@link SubprocessRunError}, return its {@link SubprocessRunResult}.
   */
  static override causeOf(err: unknown): SubprocessRunResult | undefined {
    const result = RunError.causeOf(err);
    return result instanceof SubprocessRunResult ? result : undefined;
  }
}

export class SubprocessRunResult extends RunResult {
  constructor(
    command: Command,
    public override readonly options: SubprocessRunOptions | undefined,
    public readonly process: ChildProcess,
    public override readonly stdoutBuffer: Buffer | undefined,
    public readonly stderrBuffer: Buffer | undefined,
  ) {
    super(command, options);
  }

  /** Captured stdout as a string, or `undefined` if stdout was not piped/captured. */
  override get stdout() {
    return this.stdoutBuffer?.toString();
  }

  /** Captured stderr as a string, or `undefined` if stderr was not piped/captured. */
  override get stderr() {
    return this.stderrBuffer?.toString();
  }

  override get exitCode() {
    return this.process.exitCode;
  }

  /** Signal that terminated the process, or `null` if it exited normally or has not exited. */
  get signalCode() {
    return this.process.signalCode;
  }

  override checkFails() {
    if (
      this.signalCode != null &&
      !(this.options?.allowedExitSignals ?? []).includes(this.signalCode)
    )
      return true;
    return super.checkFails();
  }

  override checkError() {
    return new SubprocessRunError(this);
  }
}

type StdioStream = WriteStream | ReadStream | Socket;

/**
 * Check if stream can be passed to {@link child_process.spawn} `stdio` argument.
 *
 * According to {@link https://nodejs.org/api/child_process.html#optionsstdio}: "Share a readable or
 * writable stream that refers to a tty, file, socket, or a pipe with the child process. The
 * stream's underlying file descriptor is duplicated in the child process to the fd that corresponds
 * to the index in the stdio array. The stream must have an underlying descriptor."
 */
function isValidStdioStream(stream: Stream): stream is StdioStream {
  return stream instanceof WriteStream || stream instanceof ReadStream || stream instanceof Socket;
}

/**
 * Convert `stdin/stdout/stderr` options in {@link SubprocessRunOptions} to descriptors suitable for
 * passing to {@link child_process.spawn}.
 */
function buildStdio({ input, stdin, stdout, stderr }: SubprocessRunOptions) {
  const spawnIn: IOType | StdioStream = input
    ? "pipe"
    : stdin === undefined
      ? "inherit"
      : stdin == "pipe" || stdin == "ignore"
        ? stdin
        : isValidStdioStream(stdin)
          ? stdin
          : "pipe";

  if (input) assert(stdin === undefined, "Can not pass both 'stdin' and 'input' properties");

  const asyncCtx = AsyncContext.get();
  stdout = stdout ?? asyncCtx.stdout;
  stderr = stderr ?? asyncCtx.stderr;

  const spawnOut: IOType | StdioStream =
    stdout === process.stdout
      ? "inherit"
      : stdout === "pipe" || stdout === "ignore"
        ? stdout
        : isValidStdioStream(stdout)
          ? stdout
          : "pipe";

  const spawnErr: IOType | StdioStream =
    stderr === process.stderr
      ? "inherit"
      : stderr === "pipe" || stderr === "ignore"
        ? stderr
        : stderr === "stdout"
          ? spawnOut
          : isValidStdioStream(stderr)
            ? stderr
            : "pipe";

  return [spawnIn, spawnOut, spawnErr] as const;
}

/**
 * Similar to {@link child_process.spawn}.
 *
 * When {@link SubprocessRunOptions.shell} is truthy, a multi-element argv `command` is rejected at
 * runtime per Node's DEP0190 — pass a single string (or 1-element argv) instead.
 */
export function spawn(command: Command, options?: SubprocessRunOptions) {
  const signal = resolveAbortSignal(options?.signal);

  const cmd = options?.shell
    ? joinCommand(command, true /* shell */)
    : typeof command === "string"
      ? command
      : command[0];
  const args = options?.shell || typeof command === "string" ? [] : command.slice(1);

  logRun(command, options?.log);

  // append given env to that of the process
  if (options?.env) options = { ...options, env: { ...process.env, ...options.env } };
  const stdio = buildStdio(options ?? {});
  const proc = child_process.spawn(cmd, args, {
    ...options,
    signal,
    stdio: [...stdio], // convert readonly array to mutable
  });

  const [spawnIn, spawnOut, spawnErr] = stdio;

  if (options?.input) {
    assert(spawnIn === "pipe");
    proc.stdin!.end(options.input);
  } else if (
    options?.stdin &&
    options.stdin !== "pipe" &&
    options.stdin !== "ignore" &&
    !isValidStdioStream(options.stdin)
  ) {
    assert(spawnIn === "pipe");
    options.stdin.pipe(proc.stdin!);
  }

  const asyncCtx = AsyncContext.get();
  const stdout = options?.stdout ?? asyncCtx.stdout;
  const stderr = options?.stderr ?? asyncCtx.stderr;

  if (stderr === "stdout" && stdout === "pipe") {
    assert(spawnOut === "pipe" && spawnErr === "pipe");
    const output = new PassThrough({ emitClose: true });
    const procOut = proc.stdout!;
    const procErr = proc.stderr!;
    procOut.pipe(output, { end: false });
    procErr.pipe(output, { end: false });

    // close merged output only when both stdout/stderr pipes are closed
    procOut.on("close", () => {
      if (procErr.closed) output.end();
    });
    procErr.on("close", () => {
      if (procOut.closed) output.end();
    });

    // we use those later in `run` to extract all output
    proc.stdout = output;
    proc.stderr = null;
  }

  if (spawnOut === "pipe" && stdout instanceof Stream) {
    proc.stdout!.pipe(stdout, { end: false });
    proc.stdout = null;
  }

  if (spawnErr === "pipe") {
    if (stderr === "stdout" && stdout instanceof Stream) {
      proc.stderr!.pipe(stdout, { end: false });
      proc.stderr = null;
    } else if (stderr instanceof Stream) {
      proc.stderr!.pipe(stderr, { end: false });
      proc.stderr = null;
    }
  }

  return proc;
}

/**
 * Behaves similarly to {@link exec} but allows customizing stdin/stdout/stderr behavior like
 * {@link child_process.spawn}.
 *
 * When {@link SubprocessRunOptions.shell} is truthy, a multi-element argv `command` is rejected at
 * runtime per Node's DEP0190 — pass a single string (or 1-element argv) instead.
 */
export function run(command: Command, options?: SubprocessRunOptions) {
  const proc = spawn(command, options);

  const procPromise = new Promise<void>((resolve, reject) => {
    proc.on("error", (err) => {
      reject(new SpawnError(command, options, err));
    });
    proc.on("exit", () => {
      resolve();
    });
  });

  const promise: Promise<SubprocessRunResult> = Promise.all([
    procPromise,
    proc.stdout ? consumers.buffer(proc.stdout) : undefined,
    proc.stderr ? consumers.buffer(proc.stderr) : undefined,
  ])
    .then(([_, stdout, stderr]) => new SubprocessRunResult(command, options, proc, stdout, stderr))
    .then((result) => {
      if (options?.check) result.check();
      return result;
    });

  const promiseWithChild = promise as PromiseWithChild<SubprocessRunResult>;
  promiseWithChild.child = proc;
  return promiseWithChild;
}

/**
 * Convenience alias for a runner that takes {@link SubprocessRunOptions}.
 *
 * Result is typed as the abstract {@link RunResult} so that non-subprocess runners (e.g. VSCode
 * tasks) can also satisfy this contract; callers needing subprocess-specific fields should narrow
 * with `instanceof SubprocessRunResult` (or use {@link SubprocessRunError.causeOf}).
 */
export type SubprocessRunner = Runner<SubprocessRunOptions>;

/**
 * Wraps {@link run} by adding default overridable run option.
 */
export function subprocessRunner(
  options?: SubprocessRunOptions,
): Runner<SubprocessRunOptions, SubprocessRunResult> {
  return async (command, opts) => run(command, deepMerge(options, opts));
}
