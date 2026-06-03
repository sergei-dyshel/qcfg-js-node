import { lockFnWithHooks, Mutex } from "@sergei-dyshel/typescript";
import { assert, assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout } from "node:timers/promises";
import { AsyncContext } from "../lib";

const mutex = new Mutex();
const LOCK_ID = "mutex";

function verify(stage: string) {
  const expected = mutex.isLocked();
  const actual = AsyncContext.get().locks.has(LOCK_ID);
  assert(
    expected === actual,
    `Verification failed ${stage}, expected lock ${expected ? "to be" : "NOT to be"} in the context`,
  );
}

class ExpectedError extends Error {
  constructor() {
    super("expected");
  }
}

void suite("async-context", () => {
  void suite("async-local-storage", { only: true }, () => {
    void test("enter-with", async () => {
      const asc = new AsyncLocalStorage<string>();
      const CONTEXT = "in-context";
      asc.enterWith(CONTEXT);
      assertDeepEqual(asc.getStore(), CONTEXT);
      const promise = setTimeout(100).then(() => {
        assertDeepEqual(asc.getStore(), CONTEXT);
      });
      assertDeepEqual(asc.getStore(), CONTEXT);
      await promise;
      assertDeepEqual(asc.getStore(), CONTEXT);
    });
    void test("run-sync", async () => {
      const asc = new AsyncLocalStorage<string>();
      const CONTEXT = "in-context";
      const promise = asc.run(CONTEXT, async () => {
        assertDeepEqual(asc.getStore(), CONTEXT);
        await setTimeout(100);
        assertDeepEqual(asc.getStore(), CONTEXT);
      });
      assertDeepEqual(asc.getStore(), undefined);
      await promise;
      assertDeepEqual(asc.getStore(), undefined);
    });
    void test("run-await", async () => {
      const asc = new AsyncLocalStorage<string>();
      const CONTEXT = "in-context";
      await asc.run(CONTEXT, async () => {
        assertDeepEqual(asc.getStore(), CONTEXT);
        await setTimeout(100);
        assertDeepEqual(asc.getStore(), CONTEXT);
      });
      assertDeepEqual(asc.getStore(), undefined);
    });
  });

  void suite("run-with-lock-fn", () => {
    /**
     * Callback does not throw
     */
    void test("lock-id success", async () => {
      verify("at start");
      let promise: Promise<void> | undefined;

      await AsyncContext.runWithLockFn(mutex.lockFn, LOCK_ID, async () => {
        promise = setTimeout(1000).then(() =>
          // this verification runs after main callback finished and lock is released
          // it showcases why HierarchicalSet is needed
          verify("during setTimeout triggered after releasing the lock"),
        );
        await setTimeout(100);
        verify("inside wrapped function");
        await setTimeout(100);
      });

      verify("after releasing the lock");
      await promise;
    });

    /**
     * Callback throws. Lock is still released.
     */
    void test("lock-id callback failure", async () => {
      verify("at start");

      await assertRejects(
        async () =>
          await AsyncContext.runWithLockFn(mutex.lockFn, LOCK_ID, async () => {
            await setTimeout(100);
            verify("inside wrapped function");
            await setTimeout(100);
            throw new ExpectedError();
          }),
        ExpectedError,
      );

      verify("after releasing the lock");
    });

    /**
     * Acquire throws, lock is not acquired.
     */
    void test("lock-id acquire failure", async () => {
      verify("at start");

      await assertRejects(
        async () =>
          await AsyncContext.runWithLockFn(
            lockFnWithHooks(mutex.lockFn, {
              preAcquire: () => {
                verify("before lock acquire");
                throw new ExpectedError();
              },
            }),
            LOCK_ID,
            () => {
              throw new Error("should not get here");
            },
          ),
        ExpectedError,
      );

      verify("after releasing the lock");
    });
  });
});
