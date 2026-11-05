import { normalizeArray } from "@sergei-dyshel/typescript/array";
import { causedByReason } from "@sergei-dyshel/typescript/error";
import {
  type Arrayable,
  type Awaitable,
  type ElementType,
  extendsType,
} from "@sergei-dyshel/typescript/types";
import { abortSignalContext, isAbortError, removeAbortSignalListenersLimit } from "./abort-signal";
import { isErrnoException } from "./error";
import type * as Terminal from "./terminal";

type SignalsType = ElementType<typeof OnTerminate.SIGNALS>;

// REFACTOR: rename to Terminate and move to separate file (export as namespace)
export namespace OnTerminate {
  /** Signals that {@link OnTerminate} handles. */
  export const SIGNALS = extendsType<NodeJS.Signals[]>()(["SIGTERM", "SIGINT"]);

  const controller = new AbortController();
  let installed = false;
  let enabled = true;
  let confirming = false;
  let confirm: Confirm | undefined;

  /** Asked whether the caught signal should terminate; `false` swallows the signal. */
  export type Confirm = (signal: SignalsType) => Promise<boolean>;

  export function signal() {
    return controller.signal;
  }

  /**
   * Ask `fn` whether a caught signal should terminate, see {@link Confirm}.
   *
   * Set it around an operation that should ask before giving up (e.g. a run that would leave a long
   * task unattended), and reset it with `undefined` afterwards. Without it every signal terminates.
   * A signal caught while the question is still open terminates right away, unless `fn` handles
   * signals itself as {@link Terminal.confirm} does.
   *
   * NOTE: a rejection of `fn` is not handled and crashes the process with exit code 1.
   * {@link Terminal.confirm} rejects when the user presses Ctrl-C at its question or a signal
   * arrives while it is open, since it disables this handler while it asks.
   */
  export function setConfirm(fn: Confirm | undefined) {
    confirm = fn;
  }

  function handler(signal: SignalsType) {
    // the handler stays installed while disabled, so the signal is swallowed rather than fatal
    if (!enabled) return;
    process.stderr.write(`Caught ${signal}\n`);
    // catching signal during confirmation should terminate immediately
    if (confirm !== undefined && !confirming) {
      confirming = true;
      /*
       * A rejected confirm is not handled, so it crashes the process with exit code 1. Pending
       * `finally` blocks do not run, as with an uncaught exception.
       */
      void confirm(signal)
        .then((answer) => {
          if (answer) terminate(signal);
        })
        .finally(() => (confirming = false));
      return;
    }
    terminate(signal);
  }

  function terminate(signal: SignalsType) {
    // remove handlers so that second press of Ctrl-C will cancellation flow (which may be stuck/long too)
    // IMPROVE: only remove this handler
    for (const signal of SIGNALS) process.removeAllListeners(signal);
    controller.abort(signal);
  }

  /**
   * Install signal handlers and add {@link AbortSignal} to async context
   */
  export function install() {
    if (installed) return;
    // stays installed: termination removes the handler with all other listeners of the signals
    listenOnSignals(SIGNALS, handler);
    removeAbortSignalListenersLimit(signal());
    addSignal();
    installed = true;
  }

  /** Make the installed signal handler act on signals again after {@link disable}. */
  export function enable() {
    enabled = true;
  }

  /**
   * Make the installed signal handler ignore signals (e.g. while a child process handles Ctrl-C),
   * until disposing the result restores its previous state.
   */
  export function disable(): Disposable {
    const wasEnabled = enabled;
    enabled = false;
    return {
      [Symbol.dispose]: () => {
        if (wasEnabled) enable();
      },
    };
  }

  /**
   * Add terminate signal to current async context
   */
  export function addSignal() {
    abortSignalContext.enterWithAdded(signal());
  }

  /**
   * Remove the terminate signal from the current async context, see {@link addSignal}.
   */
  export function clearSignal() {
    abortSignalContext.enterWith(undefined);
  }

  /**
   * Whether error was caused by {@link AbortSignal}
   */
  export function causedBySignal(err: unknown) {
    return causedByReason(err, (err) =>
      isAbortError(err) &&
      typeof err.cause === "string" &&
      SIGNALS.includes(err.cause as SignalsType)
        ? (err.cause as SignalsType)
        : undefined,
    );
  }

  /**
   * Terminate process if error was caused by observed signals
   */
  export function killIfCausedBy(err: unknown) {
    const signal = causedBySignal(err);
    // Should work because we remove listeners upon receiving signal
    if (signal) {
      process.stderr.write(`Exiting on ${signal}\n`);
      process.kill(process.pid, signal);
      return true;
    }
    // XXX: not sure return value is needed
    return false;
  }
}

/**
 * Listen to the signals with the handler, until the returned object is disposed.
 */
export function listenOnSignals<S extends NodeJS.Signals>(
  signals: Arrayable<S>,
  handler: (signal: S) => void,
): Disposable {
  const list = normalizeArray(signals);
  for (const signal of list) process.on(signal, handler);
  return {
    [Symbol.dispose]: () => {
      for (const signal of list) process.off(signal, handler);
    },
  };
}

/**
 * Send a signal to a process, returning whether it still existed.
 *
 * Signal `0` sends nothing and only checks that the process exists.
 *
 * REFACTOR: use this function everywhere instead of process.kill()
 */
export function signalProcess(pid: number, signal: NodeJS.Signals | 0) {
  try {
    process.kill(pid, signal);
    return true;
  } catch (err) {
    if (isErrnoException(err) && err.code === "ESRCH") return false;
    throw err;
  }
}

/**
 * Run function when chdir-ed into given directory.
 *
 * Guarantees that after running the function `cwd` won't be changed.
 */
export async function withChdir(dir: string, fn: () => Awaitable<void>) {
  const cwd = process.cwd();
  try {
    process.chdir(dir);
    await fn();
  } finally {
    process.chdir(cwd);
  }
}

/** Node flags that commands built by `qcfg-build` turn on, keyed by environment variable. */
export const NODE_FLAGS_ENV = {
  INSPECT: "--inspect",
  INSPECT_BRK: "--inspect-brk",
  TRACE_WARNINGS: "--trace-warnings",
} as const;

/**
 * Unset Node flag environment variables so that child processes do not inherit them.
 *
 * Clears the {@link NODE_FLAGS_ENV} variables and `NODE_OPTIONS`, where the VSCode JavaScript
 * debugger injects its bootloader. Without this, e.g. a command started under the debugger would
 * make every command it runs try to start under the debugger too.
 */
export function clearNodeFlagsEnv() {
  for (const name of Object.keys(NODE_FLAGS_ENV))
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
    delete process.env[name];
  delete process.env["NODE_OPTIONS"];
}
