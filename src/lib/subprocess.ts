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
import { assert, assertNotNull } from "@sergei-dyshel/typescript/error";
import type {
  ChildProcess,
  CommonOptions,
  IOType,
  MessagingOptions,
  PromiseWithChild,
  SpawnOptions,
  SpawnSyncOptions,
  exec,
} from "node:child_process";
import * as child_process from "node:child_process";
import { ReadStream, WriteStream, closeSync, openSync } from "node:fs";
import { Socket } from "node:net";
import { constants } from "node:os";
import { PassThrough, Stream, type Readable, type Writable } from "node:stream";
import * as consumers from "node:stream/consumers";
import { OnTerminate } from "./process";
import {
  RunError as BaseRunError,
  RunResult as BaseRunResult,
  joinCommand,
  logRun,
  resolveAbortSignal,
  type RunOptions as BaseRunOptions,
  type Runner as BaseRunner,
  type Command,
} from "./runner";
import { StdioContext } from "./stdio";

// REFACTOR: make pipe/ignore/stdout enum constants instead.

/** Subset of {@link IOType} */
type StdioType = "pipe" | "ignore";

// PRIVATE
interface SubprocessStdioOptions {
  /** Similar to {@link SpawnSyncOptions.input}, pass this text to stdin. */
  input?: string;
  stdin?: StdioType | Readable;
  stdout?: StdioType | Writable | FileOutput;
  stderr?:
    | StdioType
    | Writable
    | FileOutput
    /** Redirect stderr to stdout */
    | "stdout";
}

/**
 * Redirect a child's output stream into a file.
 *
 * Pass an instance as {@link RunOptions.stdout} or {@link RunOptions.stderr}.
 */
export class FileOutput {
  constructor(readonly path: string) {}
}

export interface RunOptions extends BaseRunOptions, SubprocessStdioOptions {
  /**
   * Maximum time (in ms) the process is allowed to run before being killed. See
   * {@link CommonOptions.timeout}.
   */
  timeout?: number;

  /** Signal used to kill the process on timeout or abort. See {@link MessagingOptions.killSignal}. */
  killSignal?: NodeJS.Signals | number;

  /** Signals that are allowed as a successful termination cause. */
  allowedExitSignals?: NodeJS.Signals[];

  /**
   * Start the process as the leader of a new process group. See {@link SpawnOptions.detached}.
   *
   * A child in the parent's group gets the terminal's Ctrl-C (SIGINT) directly from the kernel,
   * before any handler of the parent runs. In its own group it does not, so the parent decides what
   * a termination request does to it (e.g. a graceful stop, by signalling it itself).
   */
  detached?: boolean;

  /**
   * Disable the {@link OnTerminate} signal handler until the process exits.
   *
   * SIGINT/SIGTERM then reaches only the child (as the terminal's foreground process group),
   * instead of also aborting the current process and with it killing the child. Honored by
   * {@link run} only, {@link spawn} ignores it.
   *
   * IMPROVE: overlapping runs re-enable the handler as soon as the first of them exits.
   */
  disableOnTerminate?: boolean;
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
    public readonly options: RunOptions | undefined,
    err: unknown,
  ) {
    super("Spawning process failed", { cause: err });
  }
}

/** {@link BaseRunError} subclass that includes the terminating signal in its message. */
export class RunError extends BaseRunError {
  constructor(public override readonly result: RunResult) {
    super(result);
    this.message = result.signalCode
      ? `Command '${joinCommand(result.command)}' was killed by signal ${result.signalCode}`
      : RunError.exitedMessage(result);
  }

  /**
   * If given error is caused by {@link RunError}, return its {@link RunResult}.
   */
  static override causeOf(err: unknown): RunResult | undefined {
    const result = super.causeOf(err);
    return result instanceof RunResult ? result : undefined;
  }
}

export class RunResult extends BaseRunResult {
  constructor(
    command: Command,
    public override readonly options: RunOptions | undefined,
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
    return new RunError(this);
  }
}

type StdioStream = WriteStream | ReadStream | Socket;

/** A stdio slot as passed to {@link child_process.spawn}: a mode, a stream, or a raw descriptor. */
type StdioSlot = IOType | StdioStream | number;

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
 * Convert `stdin/stdout/stderr` options in {@link RunOptions} to descriptors suitable for passing to
 * {@link child_process.spawn}.
 *
 * {@link FileOutput} targets are opened here; the returned `fds` must be closed by the caller once
 * {@link child_process.spawn} has returned.
 */
function buildStdio({ input, stdin, stdout, stderr }: RunOptions) {
  const fds: number[] = [];
  const openOutput = (output: FileOutput) => {
    let fd: number;
    try {
      fd = openSync(output.path, "w");
    } catch (err) {
      // the caller gets no descriptors to close when this throws
      for (const opened of fds) closeSync(opened);
      throw err;
    }
    fds.push(fd);
    return fd;
  };

  const spawnIn: StdioSlot =
    input === undefined
      ? stdin === undefined
        ? "inherit"
        : stdin == "pipe" || stdin == "ignore" || isValidStdioStream(stdin)
          ? stdin
          : "pipe"
      : "pipe";

  if (input !== undefined)
    assert(stdin === undefined, "Can not pass both 'stdin' and 'input' properties");

  const streams = StdioContext.get();
  stdout ??= streams.stdout;
  stderr ??= streams.stderr;

  const spawnOut: StdioSlot =
    stdout === process.stdout
      ? "inherit"
      : stdout === "pipe" || stdout === "ignore"
        ? stdout
        : stdout instanceof FileOutput
          ? openOutput(stdout)
          : isValidStdioStream(stdout)
            ? stdout
            : "pipe";

  const spawnErr: StdioSlot =
    stderr === process.stderr
      ? "inherit"
      : stderr === "pipe" || stderr === "ignore"
        ? stderr
        : stderr === "stdout"
          ? spawnOut
          : stderr instanceof FileOutput
            ? openOutput(stderr)
            : isValidStdioStream(stderr)
              ? stderr
              : "pipe";

  return { stdio: [spawnIn, spawnOut, spawnErr] as const, fds };
}

/**
 * Pass the input text to the child's stdin, or pipe the given stdin stream into it.
 */
function feedStdin(proc: ChildProcess, spawnIn: StdioSlot, options: RunOptions | undefined) {
  if (options?.input !== undefined) {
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
}

/**
 * Wire the child's stdio to the input text and the streams given in the options.
 */
function wireStdio(
  proc: ChildProcess,
  stdio: readonly [StdioSlot, StdioSlot, StdioSlot],
  options: RunOptions | undefined,
) {
  const [spawnIn, spawnOut, spawnErr] = stdio;

  feedStdin(proc, spawnIn, options);

  const streams = StdioContext.get();
  const stdout = options?.stdout ?? streams.stdout;
  const stderr = options?.stderr ?? streams.stderr;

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
}

/**
 * Similar to {@link child_process.spawn}.
 *
 * When {@link RunOptions.shell} is truthy, a multi-element argv `command` is rejected at runtime per
 * Node's DEP0190 — pass a single string (or 1-element argv) instead.
 */
export function spawn(command: Command, options?: RunOptions): ChildProcess {
  const signal = resolveAbortSignal(options?.signal);

  const cmd = options?.shell
    ? joinCommand(command, true /* shell */)
    : typeof command === "string"
      ? command
      : command[0];
  const args = typeof command === "string" || options?.shell ? [] : command.slice(1);

  logRun(command, options?.log);

  // append given env to that of the process
  if (options?.env) options = { ...options, env: { ...process.env, ...options.env } };
  const { stdio, fds } = buildStdio(options ?? {});
  let proc: ChildProcess;
  try {
    proc = child_process.spawn(cmd, args, {
      ...options,
      signal,
      stdio: [...stdio], // convert readonly array to mutable
    });
  } finally {
    // `spawn` returns once the child has duplicated the descriptors or failed to start, and a
    // failed start emits `error` and `close` but no `exit`, so ours are closed here
    for (const fd of fds) closeSync(fd);
  }

  wireStdio(proc, stdio, options);

  return proc;
}

/**
 * Behaves similarly to {@link exec} but allows customizing stdin/stdout/stderr behavior like
 * {@link child_process.spawn}.
 *
 * When {@link RunOptions.shell} is truthy, a multi-element argv `command` is rejected at runtime per
 * Node's DEP0190 — pass a single string (or 1-element argv) instead.
 */
export function run(command: Command, options?: RunOptions) {
  const proc = spawn(command, options);
  // signal handlers run on the event loop, so disabling right after spawning misses no signal
  if (options?.disableOnTerminate) OnTerminate.disable();

  const procPromise = new Promise<void>((resolve, reject) => {
    proc.on("error", (err) => {
      if (options?.disableOnTerminate) OnTerminate.enable();
      reject(new SpawnError(command, options, err));
    });
    proc.on("exit", () => {
      if (options?.disableOnTerminate) OnTerminate.enable();
    });
    // the last of the output can reach a stream given as stdout or stderr after `exit`
    proc.on("close", () => resolve());
  });

  const promise: Promise<RunResult> = Promise.all([
    procPromise,
    proc.stdout ? consumers.buffer(proc.stdout) : undefined,
    proc.stderr ? consumers.buffer(proc.stderr) : undefined,
  ])
    .then(([_, stdout, stderr]) => new RunResult(command, options, proc, stdout, stderr))
    .then((result) => {
      if (options?.check) result.check();
      return result;
    });

  const promiseWithChild = promise as PromiseWithChild<RunResult>;
  promiseWithChild.child = proc;
  return promiseWithChild;
}

/**
 * Convenience alias for a runner that takes {@link RunOptions}.
 *
 * Result is typed as the abstract {@link BaseRunResult} so that non-subprocess runners (e.g. VSCode
 * tasks) can also satisfy this contract; callers needing subprocess-specific fields should narrow
 * with `instanceof RunResult` (or use {@link RunError.causeOf}).
 */
export type Runner = BaseRunner<RunOptions>;

/**
 * Wraps {@link run} by adding default overridable run option.
 */
export function runner(options?: RunOptions): BaseRunner<RunOptions, RunResult> {
  return async (command, opts) => run(command, deepMerge(options, opts));
}

/**
 * Read the exit code of an exited process, mapping a death by signal to the shell's `128 + signal`.
 */
export function processExitCode(proc: ChildProcess) {
  if (proc.signalCode !== null) return 128 + constants.signals[proc.signalCode];
  assertNotNull(proc.exitCode, "Process has not exited");
  return proc.exitCode;
}
