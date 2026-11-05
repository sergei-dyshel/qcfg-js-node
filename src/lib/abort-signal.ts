import { filterNonNull } from "@sergei-dyshel/typescript/array";
import type { AsyncLocalStorage } from "node:async_hooks";
import { setMaxListeners } from "node:events";
import { clearTimeout, setTimeout, type TimerOptions } from "node:timers";
import { setTimeout as setTimeoutPromise } from "node:timers/promises";
import { AsyncLocalStore } from "./async-context";
import { isErrnoException } from "./error";

/**
 * Async-local {@link AbortSignal} that nested signals can be merged with rather than replace.
 *
 * Use {@link AbortSignalContext.runWithAdded} and {@link AbortSignalContext.enterWithAdded} where
 * possible: the inherited {@link AsyncLocalStorage.run}, {@link AsyncLocalStorage.enterWith} and
 * {@link AsyncLocalStore.with} replace the current signal instead of merging with it.
 */
export class AbortSignalContext extends AsyncLocalStore<AbortSignal | undefined> {
  constructor() {
    super(undefined);
  }

  /** Like {@link AsyncLocalStorage.run} but merges the signal with the current one. */
  runWithAdded<R, TArgs extends unknown[]>(
    signal: AbortSignal | undefined,
    callback: (...args: TArgs) => R,
    ...args: TArgs
  ): R {
    return this.run(this.merged(signal), callback, ...args);
  }

  /** Like {@link AsyncLocalStorage.enterWith} but merges the signal with the current one. */
  enterWithAdded(signal: AbortSignal | undefined) {
    this.enterWith(this.merged(signal));
  }

  /**
   * Replacement for promisified version of {@link setTimeoutPromise} that respects current context's
   * {@link AbortSignal}
   */
  async setTimeoutPromise<T = void>(delay: number, value?: T, options?: TimerOptions) {
    return await setTimeoutPromise(delay, value, {
      ...options,
      signal: this.merged(options?.signal),
    });
  }

  /**
   * Run the callback after the delay like {@link setTimeout}, unless the context's signal aborts.
   *
   * Unlike {@link setTimeout}, it returns a handle with only `close()`, not a `NodeJS.Timeout`:
   * closing the handle also removes the abort listener, which {@link clearTimeout} on the timer
   * itself would leave attached to the signal.
   */
  setTimeout<TArgs extends unknown[]>(
    callback: (...args: TArgs) => void,
    delay?: number,
    ...args: TArgs
  ) {
    const signal = this.get();
    // also stops listening for the abort, so a timer closed before it fires leaves no listener
    const close = () => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", close);
    };
    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", close);
      callback(...args);
    }, delay);
    if (signal?.aborted) clearTimeout(timeout);
    else signal?.addEventListener("abort", close, { once: true });
    return { close };
  }

  /** Current signal merged with the given one, or the current signal as is if none is given. */
  private merged(signal: AbortSignal | undefined) {
    return signal === undefined ? this.get() : anyAbortSignal(this.get(), signal);
  }
}

/** Singleton {@link AbortSignalContext} shared by all code that respects the ambient signal. */
export const abortSignalContext = new AbortSignalContext();

/**
 * More convenient version of {@link AbortSignal.any} which also ignores undefined arguments
 */
export function anyAbortSignal(...signals: (AbortSignal | undefined)[]): AbortSignal | undefined {
  const realSignals = filterNonNull(signals);
  if (realSignals.length === 0) return undefined;
  const signal = AbortSignal.any(realSignals);
  removeAbortSignalListenersLimit(signal);
  return signal;
}

/**
 * Whether error was caused by {@link AbortSignal.abort}
 *
 * Abort reason is stored in {@link Error.cause}
 */
export function isAbortError(err: unknown): err is NodeJS.ErrnoException {
  return isErrnoException(err) && err.name === "AbortError" && err.code === "ABORT_ERR";
}

/**
 * Remove limit on listeners for signal.
 *
 * AbortSignal may propagates everywhere so there may be many abort listeners.
 *
 * DEP: won't be needed in node v24, see https://github.com/nodejs/node/pull/55816
 */
export function removeAbortSignalListenersLimit(signal: AbortSignal) {
  setMaxListeners(Infinity, signal);
}
