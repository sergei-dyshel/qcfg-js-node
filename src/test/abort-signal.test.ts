import { assert, assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout } from "node:timers/promises";
import { AbortSignalContext, isAbortError } from "../lib";

/** Asserts that the signal is defined and returns whether it is aborted. */
function isAborted(signal: AbortSignal | undefined) {
  assert(signal !== undefined, "Expected signal to be defined");
  return signal.aborted;
}

/**
 * Tests for {@link AbortSignalContext}.
 */
void suite("abort-signal-context", () => {
  /**
   * Signal passed to {@link AbortSignalContext.runWithAdded} is merged with the current one.
   */
  void suite("run-with-added", () => {
    /**
     * Without an outer signal, the store holds a signal that follows the passed one.
     */
    void test("single", async () => {
      const ctx = new AbortSignalContext();
      const controller = new AbortController();
      assertDeepEqual(ctx.get(), undefined);
      await ctx.runWithAdded(controller.signal, async () => {
        await setTimeout(10);
        assertDeepEqual(isAborted(ctx.get()), false);
        controller.abort();
        assertDeepEqual(isAborted(ctx.get()), true);
      });
      // previous (undefined) signal is back once the callback completes
      assertDeepEqual(ctx.get(), undefined);
    });

    /**
     * Aborting either the outer or the inner signal aborts the merged signal.
     */
    void test("nested-merge", async () => {
      for (const which of ["outer", "inner"] as const) {
        const ctx = new AbortSignalContext();
        const outer = new AbortController();
        const inner = new AbortController();
        await ctx.runWithAdded(outer.signal, async () => {
          const outerSignal = ctx.get();
          await ctx.runWithAdded(inner.signal, async () => {
            await setTimeout(10);
            assertDeepEqual(isAborted(ctx.get()), false);
            const toAbort = which === "outer" ? outer : inner;
            toAbort.abort();
            // merged signal is aborted regardless of which of the two was aborted
            assertDeepEqual(isAborted(ctx.get()), true);
          });
          // outer flow gets its own signal back, aborted only if the outer controller was
          assertDeepEqual(isAborted(ctx.get()), which === "outer");
          assert(ctx.get() === outerSignal, "Expected outer signal to be restored");
        });
      }
    });

    /**
     * Running with `undefined` keeps the current signal instead of clearing it.
     */
    void test("undefined-keeps-current", async () => {
      const ctx = new AbortSignalContext();
      const controller = new AbortController();
      await ctx.runWithAdded(controller.signal, async () => {
        const current = ctx.get();
        await ctx.runWithAdded(undefined, async () => {
          await setTimeout(10);
          assert(ctx.get() === current, "Expected current signal to be kept");
        });
      });
    });
  });

  /**
   * {@link AbortSignalContext.enterWithAdded} merges into the rest of the current flow.
   */
  void test("enter-with-added", async () => {
    const ctx = new AbortSignalContext();
    const outer = new AbortController();
    const added = new AbortController();
    await ctx.runWithAdded(outer.signal, async () => {
      ctx.enterWithAdded(added.signal);
      await setTimeout(10);
      // merged signal persists across awaits and follows the added signal
      assertDeepEqual(isAborted(ctx.get()), false);
      added.abort();
      assertDeepEqual(isAborted(ctx.get()), true);
    });
    // `enterWithAdded()` inside the callback does not leak to the caller
    assertDeepEqual(ctx.get(), undefined);
  });

  /**
   * Plain {@link AsyncLocalStorage.enterWith} still replaces the signal, e.g. to restore `saved`.
   */
  void test("with-saved-restore", async () => {
    const ctx = new AbortSignalContext();
    const outer = new AbortController();
    const inner = new AbortController();
    await ctx.runWithAdded(outer.signal, async () => {
      const outerSignal = ctx.get();
      await ctx.with(inner.signal, async (saved) => {
        // `saved` is the outer signal that was current before `with()`
        assert(saved === outerSignal, "Expected saved to be the outer signal");
        ctx.enterWith(saved);
        await setTimeout(10);
        inner.abort();
        // the inner signal no longer affects the flow after restoring `saved`
        assertDeepEqual(isAborted(ctx.get()), false);
      });
    });
  });

  /**
   * {@link AbortSignalContext.setTimeoutPromise} respects the ambient and the explicitly passed
   * signals.
   */
  void suite("set-timeout", () => {
    /**
     * Resolves with the value when no signal is aborted.
     */
    void test("resolves", async () => {
      const ctx = new AbortSignalContext();
      assertDeepEqual(await ctx.setTimeoutPromise(10, "value"), "value");
    });

    /**
     * Rejects with an abort error when the ambient signal is aborted.
     */
    void test("ambient-abort", async () => {
      const ctx = new AbortSignalContext();
      const controller = new AbortController();
      await ctx.runWithAdded(controller.signal, async () => {
        const promise = ctx.setTimeoutPromise(1000);
        controller.abort();
        await assertRejects(promise, isAbortError);
      });
    });

    /**
     * Rejects with an abort error when the signal passed in options is aborted.
     */
    void test("option-abort", async () => {
      const ctx = new AbortSignalContext();
      const controller = new AbortController();
      const promise = ctx.setTimeoutPromise(1000, undefined, { signal: controller.signal });
      controller.abort();
      await assertRejects(promise, isAbortError);
    });
  });
});
