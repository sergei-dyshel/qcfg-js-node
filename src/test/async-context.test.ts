import { assertDeepEqual } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout } from "node:timers/promises";
import { AsyncLocalStore } from "../lib";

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
});
