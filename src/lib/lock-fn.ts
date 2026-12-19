/**
 * @file Tracking of locks held in the current async context.
 */

import { type LockFn, lockFnWithHooks, wrapWithLockFn } from "@sergei-dyshel/typescript";
import { assert } from "@sergei-dyshel/typescript/error";
import type { AsyncLocalStorage } from "node:async_hooks";
import { AsyncLocalStore } from "./async-context";

/**
 * Async-local set of IDs of locks held in the current context.
 *
 * Mainly used for debugging, to check if specific (or any at all) lock is taken during executing
 * some code.
 *
 * This class is not used anywhere; it serves as a demonstration of {@link HierarchicalSet} usage and
 * of the {@link LocksAsyncStore.runWithLockFn} logic.
 */
export class LocksAsyncStore extends AsyncLocalStore<ReadonlySetLike<string>> {
  constructor() {
    // this empty set is never modified, only inherited via constructor
    super(new HierarchicalSet<string>());
  }

  /**
   * Like {@link AsyncLocalStorage.run} but acquires a lock and adds its ID to the store.
   */
  async runWithLockFn<R>(lockFn: LockFn, lockId: string, callback: () => R) {
    /**
     * Why HierarchicalSet is needed?
     *
     * Using plain set would not work if additional async runs are started within the callback (e.g.
     * `setTimeout`). When lock is released we want all "child" contexts to reflect that.
     */
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- the store holds only HierarchicalSet instances
    const locks = new HierarchicalSet(this.get() as HierarchicalSet<string>);
    return await this.run(
      locks,
      wrapWithLockFn(
        lockFnWithHooks(lockFn, {
          postAcquire: () => {
            locks.add(lockId);
          },
          postRelease: () => {
            locks.delete(lockId);
          },
        }),
        callback,
      ),
    );
  }
}

// PRIVATE

/**
 * Set-like structure that is used in inherit-on-write manner.
 *
 * Each copy (using constructor) stores backlink to parent set.
 *
 * Adding/removing element in parent automatically propagates to children.
 */
class HierarchicalSet<T> implements ReadonlySetLike<T> {
  private readonly selfKeys = new Set<T>();

  constructor(private readonly parent?: HierarchicalSet<T>) {}

  delete(value: T) {
    const deleted = this.selfKeys.delete(value);
    // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
    assert(deleted, `Value "${value}" is not in self set`, this);
  }

  add(value: T) {
    if (this.parent) {
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
      assert(!this.parent.has(value), `Value "${value}" is already in parent set`, this);
    }
    // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
    assert(!this.selfKeys.has(value), `Value "${value}" is already in self set`, this);
    this.selfKeys.add(value);
  }

  //
  // ReadonlySetLike interface
  //

  *keys(): Generator<T> {
    if (this.parent) yield* this.parent.keys();
    yield* this.selfKeys;
  }

  has(value: T): boolean {
    return this.selfKeys.has(value) || (this.parent?.has(value) ?? false);
  }

  get size(): number {
    return this.selfKeys.size + (this.parent?.size ?? 0);
  }
}
