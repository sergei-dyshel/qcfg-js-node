import "@sergei-dyshel/typescript/shims";

import { type LockFn, lockFnWithHooks, wrapWithLockFn } from "@sergei-dyshel/typescript";
import { normalizeArray } from "@sergei-dyshel/typescript/array";
import { assert } from "@sergei-dyshel/typescript/error";
import type { Arrayable, Awaitable, Optional } from "@sergei-dyshel/typescript/types";
import { AsyncLocalStorage } from "async_hooks";
import { Writable } from "node:stream";
import type { TimerOptions } from "node:timers";
import { setTimeout as setTimeoutPromise } from "node:timers/promises";
import { anyAbortSignal } from "./abort-signal";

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
   * manually with {@link AsyncLocalStorage.enterWith}.
   */
  with<R>(store: T, callback: (saved: T) => Promise<R>): Promise<R> {
    const saved = this.get();
    return this.run(store, () => callback(saved));
  }
}

export interface AsyncContext {
  readonly stdout: Writable;
  readonly stderr: Writable;

  readonly signal?: AbortSignal;

  /**
   * Set of IDs for locks locked in this context.
   *
   * Mainly used for debugging, to check if specific (or any at all) lock is taken during executing
   * some code.
   */
  readonly locks: ReadonlySetLike<string>;
}

const asyncContext = new AsyncLocalStorage<AsyncContext>();

/**
 * Pass-through to stream obtain during runtime with getter
 */
class WritableProxy extends Writable {
  constructor(private readonly getter: () => Writable) {
    super();
  }
  override _write(
    chunk: any,
    encoding: BufferEncoding,
    callback: (error?: Error | null) => void,
  ): void {
    // Uncomment for debugging:
    // const str =
    //   typeof chunk === "string"
    //     ? chunk
    //     : (chunk as Buffer).toString((encoding as string) === "buffer" ? "utf8" : encoding);
    this.getter()._write(chunk, encoding, callback);
  }

  override _final(callback: (error?: Error | null) => void): void {
    this.getter()._final(callback);
  }
}

export namespace AsyncContext {
  export function get(): AsyncContext {
    return {
      stdout: process.stdout,
      stderr: process.stderr,
      locks: emptyLocks,
      ...asyncContext.getStore(),
    };
  }

  export function getSignal() {
    return get().signal;
  }

  /**
   * Dynamically translates to {@link AsyncContext.stdout} if defined or to `process.stdout`}
   */
  export const stdout = new WritableProxy(() => get().stdout);

  /**
   * Dynamically translates to {@link AsyncContext.stderr} if defined or to `process.stderr`}
   */
  export const stderr = new WritableProxy(() => get().stderr);

  /**
   * Replacement for promisified version of {@link setTimeoutPromise} that respects current context's
   * {@link AbortSignal}
   */
  export async function setTimeout<T = void>(delay: number, value?: T, options?: TimerOptions) {
    return await setTimeoutPromise(delay, value, {
      ...options,
      signal: anyAbortSignal(getSignal(), options?.signal),
    });
  }

  /**
   * Run function in async context.
   *
   * Similar to {@link AsyncLocalStorage.run} but instead full context object recives series of
   * modifying functions.
   */
  export async function run<R>(modifiers: Arrayable<Modifier>, callback: () => R) {
    let context: AsyncContext = get();
    await using stack = new AsyncDisposableStack();
    for (const modifier of normalizeArray(modifiers)) {
      const [override, onDispose] = modifier(context);
      if (onDispose) stack.defer(onDispose);
      context = { ...context, ...override };
    }

    // await is needed so that DisposableStack callbacks do not run too early
    return await asyncContext.run(context, callback);
  }

  /**
   * Modify async context for the rest of execution (see {@link AsyncLocalStorage.enterWith})
   *
   * Must be used with caution, prefer {@link AsyncContext.run}.
   */
  export function enterWith(modifiers: Arrayable<SimpleModifier>) {
    let context: AsyncContext = get();
    for (const modifier of normalizeArray(modifiers)) {
      const [override] = modifier(context);
      context = { ...context, ...override };
    }
    asyncContext.enterWith(context);
  }

  /**
   * {@link AsyncContext} modifying function that can optional return a dispose callback.
   *
   * For use with {@link AsyncContext.run}
   */
  export type Modifier = (
    _: AsyncContext,
  ) => [override: Optional<AsyncContext>, onDispose?: () => Awaitable<void>];

  /**
   * {@link AsyncContext} modifying function without dispose callback.
   *
   * For use with {@link AsyncContext.run} or {@link AsyncContext.enterWith}
   */
  export type SimpleModifier = (_: AsyncContext) => [override: Optional<AsyncContext>];

  /**
   * Identity modifier - passes same context without modifications
   */
  export const identity: SimpleModifier = (ctx: AsyncContext) => [ctx];

  /**
   * Add {@link AbortSignal} to context (merges with existing signals).
   */
  export function addSignal(signal?: AbortSignal): SimpleModifier {
    return (context) => [{ ...context, signal: anyAbortSignal(context.signal, signal) }];
  }

  /**
   * Like {@link AsyncContext.run} but acquires a lock and executes the callback with adding lock ID
   * to {@link AsyncContext.locks}.
   */
  export async function runWithLockFn<R>(lockFn: LockFn, lockId: string, callback: () => R) {
    /**
     * Why HierarchicalSet is needed?
     *
     * Using plain set would not work if additional async runs are started within the callback (e.g.
     * `setTimeout`). When lock is released we want all "child" contexts to reflect that.
     */
    const locks = new HierarchicalSet(get().locks as HierarchicalSet<string>);
    return run(
      (context) => [{ ...context, locks }],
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

/**
 * This empty set is never modified, only inherited via constructor
 */
const emptyLocks = new HierarchicalSet<string>();
