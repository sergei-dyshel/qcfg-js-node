import { assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout } from "node:timers/promises";
import { AsyncLocalStore, type AsyncLocalStoreScope } from "../lib";

const CONTEXT = "in-context";

/** Creates a store defaulting to `undefined`, like unset {@link AsyncLocalStorage.getStore}. */
function newLocalStore() {
  return new AsyncLocalStore<string | undefined>(undefined);
}

/** Asserts that the store holds given value ({@link CONTEXT} by default). */
function assertContextDefined(asc: AsyncLocalStore<string | undefined>, store = CONTEXT) {
  assertDeepEqual(asc.get(), store);
}

/** Asserts that the store holds its `undefined` default. */
function assertContextNotDefined(asc: AsyncLocalStore<string | undefined>) {
  assertDeepEqual(asc.get(), undefined);
}

/**
 * Tests for the async-context module.
 */
void suite("async-context", () => {
  /**
   * Showcases how {@link AsyncLocalStorage} methods propagate the store across async flows.
   */
  void suite("async-local-storage", { only: true }, () => {
    /**
     * Store set by {@link AsyncLocalStorage.enterWith} persists across awaits and forked flows.
     */
    void test("enter-with", async () => {
      const asc = newLocalStore();
      asc.enterWith(CONTEXT);
      assertContextDefined(asc);
      const promise = setTimeout(100).then(() => {
        // flow forked after `enterWith()` inherits its store
        assertContextDefined(asc);
      });
      assertContextDefined(asc);
      await promise;
      // `enterWith()` store survives awaiting within the same flow
      assertContextDefined(asc);
    });

    /**
     * Store set by non-awaited {@link AsyncLocalStorage.run} is visible only inside the callback.
     */
    void test("run-sync", async () => {
      const asc = newLocalStore();
      const promise = asc.run(CONTEXT, async () => {
        assertContextDefined(asc);
        await setTimeout(100);
        // store is preserved across awaits inside the callback
        assertContextDefined(asc);
      });
      // callback is still pending, but `run()` already restored the previous store on return
      assertContextNotDefined(asc);
      await promise;
      /**
       * Awaiting the callback's promise does not leak its store to the caller.
       *
       * The store follows the flow in which a continuation is scheduled, not the flow that resolves
       * the promise. The callback's continuations were scheduled inside `run()` and so see
       * `CONTEXT`, but this `await` was scheduled by the caller after `run()` had already returned
       * and restored the previous store, so the caller resumes with the previous store.
       */
      assertContextNotDefined(asc);
    });

    /**
     * Store set by awaited {@link AsyncLocalStorage.run} is not visible after it completes.
     */
    void test("run-await", async () => {
      const asc = newLocalStore();
      await asc.run(CONTEXT, async () => {
        assertContextDefined(asc);
        await setTimeout(100);
        // store is preserved across awaits inside the callback
        assertContextDefined(asc);
      });
      // previous store is back once the awaited callback completes
      assertContextNotDefined(asc);
    });
  });

  /**
   * Showcases flows forked inside {@link AsyncLocalStore.with} and restoring the previous store.
   */
  void suite("async-local-store-with", () => {
    /**
     * Flow forked inside {@link AsyncLocalStore.with} restores the previous store it receives.
     */
    void test("with-saved-restore", async () => {
      const asc = newLocalStore();
      let forked: Promise<void> | undefined;
      await asc.with(CONTEXT, async (saved) => {
        forked = setTimeout(100).then(async () => {
          // runs after `with()` settled, yet still sees the store it was forked with
          assertContextDefined(asc);
          asc.enterWith(saved);
          // `saved` is the store that was current before `with()`, so the override is gone
          assertContextNotDefined(asc);
          await setTimeout(10);
          // restored store persists across awaits for the rest of the forked flow
          assertContextNotDefined(asc);
        });
        await setTimeout(10);
      });
      // the caller's flow sees the previous store while the forked flow is still pending
      assertContextNotDefined(asc);
      await forked;
    });
  });

  /**
   * Showcases which flows see the store entered by {@link AsyncLocalStore.scope}.
   */
  void suite("async-local-store-scope", () => {
    /**
     * Store entered by {@link AsyncLocalStore.scope} persists across awaits until disposal.
     */
    void test("scope-await", async () => {
      const asc = newLocalStore();
      {
        using _scope = await asc.scope(CONTEXT);
        assertContextDefined(asc);
        await setTimeout(10);
        // store is preserved across awaits inside the block
        assertContextDefined(asc);
      }
      // disposal at the end of the block restores the previous store
      assertContextNotDefined(asc);
    });

    /**
     * Disposing a nested scope restores the store of the outer scope, not the default.
     */
    void test("scope-nested", async () => {
      const asc = newLocalStore();
      {
        using _outer = await asc.scope("outer");
        {
          using _inner = await asc.scope(CONTEXT);
          await setTimeout(10);
          assertContextDefined(asc);
        }
        assertContextDefined(asc, "outer");
      }
      assertContextNotDefined(asc);
    });

    /**
     * Flow forked inside a scope outlives it and restores {@link AsyncLocalStoreScope.saved} itself.
     */
    void test("scope-saved-restore", async () => {
      const asc = newLocalStore();
      let forked: Promise<void> | undefined;
      {
        using scope = await asc.scope(CONTEXT);
        forked = setTimeout(100).then(async () => {
          // runs after the scope was disposed, yet still sees the store it was forked with
          assertContextDefined(asc);
          asc.enterWith(scope.saved);
          // `saved` is the store that was current before entering the scope
          assertContextNotDefined(asc);
          await setTimeout(10);
          // restored store persists across awaits for the rest of the forked flow
          assertContextNotDefined(asc);
        });
        await setTimeout(10);
      }
      // the main flow sees the previous store while the forked flow is still pending
      assertContextNotDefined(asc);
      await forked;
    });

    /**
     * Scope entered at the top of an async function does not leak to the caller.
     *
     * The function stops at the `await` on the scope before the `using` declaration enters its
     * store, so the store is entered in the function's own flow rather than in the caller's.
     */
    void test("scope-caller", async () => {
      const asc = newLocalStore();
      const callee = async () => {
        using _scope = await asc.scope(CONTEXT);
        assertContextDefined(asc);
        await setTimeout(10);
        assertContextDefined(asc);
      };
      const promise = callee();
      // the callee is suspended at the `await` on the scope, before entering its store
      assertContextNotDefined(asc);
      await promise;
      assertContextNotDefined(asc);
    });

    /**
     * Awaited scope enters its store only when a `using` declaration binds it.
     */
    void test("scope-unbound", async () => {
      const asc = newLocalStore();
      const scope = await asc.scope(CONTEXT);
      assertContextNotDefined(asc);
      assertThrows(() => scope.saved, /not entered/);
    });

    /**
     * Scope bound without `await` fails to compile, and the `using` declaration throws at runtime.
     */
    void test("scope-without-await", () => {
      const asc = newLocalStore();
      assertThrows(() => {
        // @ts-expect-error a promise of a scope is not disposable
        using _scope = asc.scope(CONTEXT);
      }, TypeError);
      assertContextNotDefined(asc);
    });

    /**
     * Scope inside {@link AsyncLocalStore.with} restores the store of `with()` on disposal.
     */
    void test("scope-in-with", async () => {
      const asc = newLocalStore();
      await asc.with("outer", async () => {
        {
          using _scope = await asc.scope(CONTEXT);
          await setTimeout(10);
          assertContextDefined(asc);
        }
        assertContextDefined(asc, "outer");
      });
      // `with()` restores the previous store once its callback finishes
      assertContextNotDefined(asc);
    });

    /**
     * Calling {@link AsyncLocalStore.with} inside a scope restores the scope's store afterwards.
     */
    void test("with-in-scope", async () => {
      const asc = newLocalStore();
      {
        using _scope = await asc.scope("outer");
        await asc.with(CONTEXT, async (saved) => {
          // the store saved by `with()` is the scope's
          assertDeepEqual(saved, "outer");
          await setTimeout(10);
          assertContextDefined(asc);
        });
        assertContextDefined(asc, "outer");
      }
      assertContextNotDefined(asc);
    });
  });
});
