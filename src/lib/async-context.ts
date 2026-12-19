import { assert, assertNotNull } from "@sergei-dyshel/typescript/error";
import { AsyncLocalStorage } from "node:async_hooks";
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

  /**
   * Like {@link AsyncLocalStorage.enterWith} but restores the previous store on disposal.
   *
   * A `using` declaration of the awaited scope, as in `using _ = await storage.scope(store)`,
   * enters the store until the end of the enclosing block, across awaits too. Entering waits for
   * that `await` so that the store stays in the awaiting function's own flow. Entered synchronously
   * before the first `await` of an async function, it would also change the store of the function's
   * caller.
   *
   * As with {@link AsyncLocalStore.with}, flows forked inside the scope, such as callbacks deferred
   * with `setTimeout`, still see its store after disposal. Such a flow can restore
   * {@link AsyncLocalStoreScope.saved} manually with {@link AsyncLocalStorage.enterWith}.
   *
   * NOTE: bind the awaited scope with a `using` declaration, which is what enters the store.
   */
  scope(store: T): Promise<AsyncLocalStoreScope<T>> {
    return Promise.resolve(new AsyncLocalStoreScope(this, store));
  }
}

/**
 * Disposable store override that {@link AsyncLocalStore.scope} resolves to.
 */
export class AsyncLocalStoreScope<T> implements Disposable {
  /** Set when entering the scope, with the store that was current before. */
  private entered?: { readonly saved: T };

  constructor(
    /** Async-local storage whose store the scope overrides. */
    readonly storage: AsyncLocalStore<T>,

    /** Store entered by the scope. */
    readonly store: T,
  ) {}

  /**
   * Store that was current before entering the scope.
   */
  get saved(): T {
    assertNotNull(this.entered, "Store of the scope is not entered yet");
    return this.entered.saved;
  }

  /**
   * Method restoring the saved store, entering the scope's store when the property is read.
   */
  get [Symbol.dispose](): () => void {
    /**
     * A `using` declaration reads this property once, right after the `await` on
     * {@link AsyncLocalStore.scope}, in the flow of the function that awaited it. Entering in
     * {@link AsyncLocalStore.scope} itself would run either before that `await`, in the caller's
     * flow, or after an `await` of its own, in a flow that the awaiting function does not inherit.
     *
     * `using`, `await using` and `DisposableStack.use` all read the property once, so a second read
     * means that the scope is bound twice.
     */
    assert(this.entered === undefined, "Store of the scope is already entered");
    this.entered = { saved: this.storage.get() };
    this.storage.enterWith(this.store);
    return () => {
      this.storage.enterWith(this.saved);
    };
  }
}
