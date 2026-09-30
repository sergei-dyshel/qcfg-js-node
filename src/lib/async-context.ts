import "@sergei-dyshel/typescript/shims";

import { AsyncLocalStorage } from "async_hooks";
import type { LocksAsyncStore } from "./lock-fn";

/**
 * Extension of {@link AsyncLocalStorage} with a default store and scoped overrides.
 */
export class AsyncLocalStore<T> extends AsyncLocalStorage<T> {
  constructor(readonly defaultStore: T) {
    super();
  }

  /** Current store, or default if not set; use instead of {@link AsyncLocalStorage.getStore}. */
  get(): T {
    return this.getStore() ?? this.defaultStore;
  }

  /**
   * Like {@link AsyncLocalStorage.run} but passes the previous store to the callback.
   *
   * Async flows "forked" from the callback, such as callbacks deferred with `setTimeout`, still see
   * the overridden store after the callback settles. Such a flow can restore the previous store
   * manually with {@link AsyncLocalStorage.enterWith}. See {@link LocksAsyncStore.runWithLockFn} for
   * a case-specific solution to this problem.
   */
  with<R>(store: T, callback: (saved: T) => Promise<R>): Promise<R> {
    const saved = this.get();
    return this.run(store, () => callback(saved));
  }
}
