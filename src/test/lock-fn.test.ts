import { lockFnWithHooks, Mutex } from "@sergei-dyshel/typescript";
import { assert, assertRejects } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { setTimeout } from "node:timers/promises";
import { LocksAsyncStore } from "../lib";

const mutex = new Mutex();
const LOCK_ID = "mutex";
const locksStore = new LocksAsyncStore();

function verify(stage: string) {
  const expected = mutex.isLocked();
  const actual = locksStore.get().has(LOCK_ID);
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

void suite("lock-fn", () => {
  void suite("run-with-lock-fn", () => {
    /**
     * Callback does not throw
     */
    void test("lock-id success", async () => {
      verify("at start");
      let promise: Promise<void> | undefined;

      await locksStore.runWithLockFn(mutex.lockFn, LOCK_ID, async () => {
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
          await locksStore.runWithLockFn(mutex.lockFn, LOCK_ID, async () => {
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
          await locksStore.runWithLockFn(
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
