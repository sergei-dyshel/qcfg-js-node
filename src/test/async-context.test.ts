import { assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout } from "node:timers/promises";
import { AsyncLocalStore, type AsyncLocalStoreScope } from "../lib";

const CONTEXT = "in-context";

/**
 * Store defaulting to `undefined`, like unset {@link AsyncLocalStorage.getStore}, with assertions.
 */
class TestStore extends AsyncLocalStore<string | undefined> {
  constructor() {
    super(undefined);
  }

  /** Assert that the current store is the given one. */
  assert(store: string | undefined) {
    assertDeepEqual(this.get(), store);
  }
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
      const asc = new TestStore();
      asc.enterWith(CONTEXT);
      asc.assert(CONTEXT);
      const promise = setTimeout(100).then(() => {
        // flow forked after `enterWith()` inherits its store
        asc.assert(CONTEXT);
      });
      asc.assert(CONTEXT);
      await promise;
      // `enterWith()` store survives awaiting within the same flow
      asc.assert(CONTEXT);
    });

    /**
     * Store set by non-awaited {@link AsyncLocalStorage.run} is visible only inside the callback.
     */
    void test("run-sync", async () => {
      const asc = new TestStore();
      const promise = asc.run(CONTEXT, async () => {
        asc.assert(CONTEXT);
        await setTimeout(100);
        // store is preserved across awaits inside the callback
        asc.assert(CONTEXT);
      });
      // callback is still pending, but `run()` already restored the previous store on return
      asc.assert(undefined);
      await promise;
      /**
       * Awaiting the callback's promise does not leak its store to the caller.
       *
       * The store follows the flow in which a continuation is scheduled, not the flow that resolves
       * the promise. The callback's continuations were scheduled inside `run()` and so see
       * `CONTEXT`, but this `await` was scheduled by the caller after `run()` had already returned
       * and restored the previous store, so the caller resumes with the previous store.
       */
      asc.assert(undefined);
    });

    /**
     * Store set by awaited {@link AsyncLocalStorage.run} is not visible after it completes.
     */
    void test("run-await", async () => {
      const asc = new TestStore();
      await asc.run(CONTEXT, async () => {
        asc.assert(CONTEXT);
        await setTimeout(100);
        // store is preserved across awaits inside the callback
        asc.assert(CONTEXT);
      });
      // previous store is back once the awaited callback completes
      asc.assert(undefined);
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
      const asc = new TestStore();
      let forked: Promise<void> | undefined;
      await asc.with(CONTEXT, async (saved) => {
        forked = setTimeout(100).then(async () => {
          // runs after `with()` settled, yet still sees the store it was forked with
          asc.assert(CONTEXT);
          asc.enterWith(saved);
          // `saved` is the store that was current before `with()`, so the override is gone
          asc.assert(undefined);
          await setTimeout(10);
          // restored store persists across awaits for the rest of the forked flow
          asc.assert(undefined);
        });
        await setTimeout(10);
      });
      // the caller's flow sees the previous store while the forked flow is still pending
      asc.assert(undefined);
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
      const asc = new TestStore();
      {
        using _scope = await asc.scope(CONTEXT);
        asc.assert(CONTEXT);
        await setTimeout(10);
        // store is preserved across awaits inside the block
        asc.assert(CONTEXT);
      }
      // disposal at the end of the block restores the previous store
      asc.assert(undefined);
    });

    /**
     * Disposing a nested scope restores the store of the outer scope, not the default.
     */
    void test("scope-nested", async () => {
      const asc = new TestStore();
      {
        using _outer = await asc.scope("outer");
        {
          using _inner = await asc.scope("inner");
          await setTimeout(10);
          asc.assert("inner");
        }
        asc.assert("outer");
      }
      asc.assert(undefined);
    });

    /**
     * Flow forked inside a scope outlives it and restores {@link AsyncLocalStoreScope.saved} itself.
     */
    void test("scope-saved-restore", async () => {
      const asc = new TestStore();
      let forked: Promise<void> | undefined;
      {
        using scope = await asc.scope(CONTEXT);
        forked = setTimeout(100).then(async () => {
          // runs after the scope was disposed, yet still sees the store it was forked with
          asc.assert(CONTEXT);
          asc.enterWith(scope.saved);
          // `saved` is the store that was current before entering the scope
          asc.assert(undefined);
          await setTimeout(10);
          // restored store persists across awaits for the rest of the forked flow
          asc.assert(undefined);
        });
        await setTimeout(10);
      }
      // the main flow sees the previous store while the forked flow is still pending
      asc.assert(undefined);
      await forked;
    });

    /**
     * Scope entered at the top of an async function does not leak to the caller.
     *
     * The function stops at the `await` on the scope before the `using` declaration enters its
     * store, so the store is entered in the function's own flow rather than in the caller's.
     */
    void test("scope-caller", async () => {
      const asc = new TestStore();
      const callee = async () => {
        using _scope = await asc.scope(CONTEXT);
        asc.assert(CONTEXT);
        await setTimeout(10);
        asc.assert(CONTEXT);
      };
      const promise = callee();
      // the callee is suspended at the `await` on the scope, before entering its store
      asc.assert(undefined);
      await promise;
      asc.assert(undefined);
    });

    /**
     * Awaited scope enters its store only when a `using` declaration binds it.
     */
    void test("scope-unbound", async () => {
      const asc = new TestStore();
      const scope = await asc.scope(CONTEXT);
      asc.assert(undefined);
      assertThrows(() => scope.saved, /not entered/);
    });

    /**
     * Scope bound without `await` fails to compile, and the `using` declaration throws at runtime.
     */
    void test("scope-without-await", () => {
      const asc = new TestStore();
      assertThrows(() => {
        // @ts-expect-error a promise of a scope is not disposable
        using _scope = asc.scope(CONTEXT);
      }, TypeError);
      asc.assert(undefined);
    });

    /**
     * Scope inside {@link AsyncLocalStore.with} restores the store of `with()` on disposal.
     */
    void test("scope-in-with", async () => {
      const asc = new TestStore();
      await asc.with("outer", async () => {
        {
          using _scope = await asc.scope("inner");
          await setTimeout(10);
          asc.assert("inner");
        }
        asc.assert("outer");
      });
      // `with()` restores the previous store once its callback finishes
      asc.assert(undefined);
    });

    /**
     * Calling {@link AsyncLocalStore.with} inside a scope restores the scope's store afterwards.
     */
    void test("with-in-scope", async () => {
      const asc = new TestStore();
      {
        using _scope = await asc.scope("outer");
        await asc.with("inner", async (saved) => {
          // the store saved by `with()` is the scope's
          assertDeepEqual(saved, "outer");
          await setTimeout(10);
          asc.assert("inner");
        });
        asc.assert("outer");
      }
      asc.assert(undefined);
    });
  });
});
