import { type LockFn, Mutex } from "@sergei-dyshel/typescript";
import { binarySearchPred } from "@sergei-dyshel/typescript/algo";
import { assert, fail, LoggableError } from "@sergei-dyshel/typescript/error";
import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { clearTimeout, setTimeout } from "node:timers";
import { abortSignalContext } from "./abort-signal";

const DEFAULT_RETRY_DELAY_MS = 1000;

export async function waitForever() {
  async function internal() {
    await abortSignalContext.setTimeoutPromise(10 * 1000); // 10 seconds
    await internal();
  }
  await internal();
  fail("Should never get here");
}

/**
 * Generic multi-purpose retry algorithm with exponential backoff
 *
 * Inspired by https://github.com/sindresorhus/p-retry and https://github.com/tim-kos/node-retry.
 *
 * `func` gets the number of the attempt, starting at 1.
 *
 * REFACTOR: consolidate with {@link asyncWait}, which loops over a predicate instead of a throwing
 * function (see the REFACTOR note there).
 */
export async function asyncRetry<R>(
  func: (attempt: number) => Awaitable<R>,
  options?: {
    /** Starting delay between retries, in milliseconds, by default 1 second. */
    delayMs?: number;
    /** Factor to multiply delay between attempts, by default 1 */
    backoffFactor?: number;
    /** Maximum delay between retries, in milliseconds, by default unbound */
    maxDelayMs?: number;

    /**
     * Whether each wait lasts a random time between zero and the delay ("full jitter").
     *
     * It has no effect for a `delayMs` of 1: Node runs a shorter wait after 1 ms.
     */
    jitter?: boolean;

    /**
     * Function to call on error.
     *
     * If function returns - retry, otherwise function must throw exception to stop retries.
     */
    onError?: (err: unknown) => Awaitable<void>;
  },
) {
  let delayMs = options?.delayMs ?? DEFAULT_RETRY_DELAY_MS;
  for (let attempt = 1; ; attempt++) {
    try {
      return await func(attempt);
    } catch (err) {
      await options?.onError?.(err);
      await abortSignalContext.setTimeoutPromise(
        options?.jitter ? delayMs * Math.random() : delayMs,
      );
      delayMs = Math.min(delayMs * (options?.backoffFactor ?? 1), options?.maxDelayMs ?? Infinity);
    }
  }
}

export class AsyncRequestCoalescer<T, R> {
  private readonly queue: CoalesceQueueEntry<T, R>[] = [];
  private timeout?: NodeJS.Timeout;

  constructor(
    private readonly periodMs: number,
    private readonly coalese: (_: T[]) => Promise<R[]>,
  ) {}

  async request(value: T): Promise<R> {
    return new Promise<R>((resolve, reject) => {
      this.queue.push({ value, resolve, reject });
      if (this.timeout) clearTimeout(this.timeout);
      this.timeout = setTimeout(() => {
        void this.onTimeout();
      }, this.periodMs);
    });
  }

  private async onTimeout() {
    const entries = this.queue.splice(0 /* start */);
    const values = entries.map((entry) => entry.value);
    try {
      const results = await this.coalese(values);
      for (const [i, entry] of entries.entries()) entry.resolve(results[i]);
    } catch (err) {
      for (const entry of entries) entry.reject(err);
    }
  }
}

/**
 * Poll `predicate` every `intervalMs` until it holds.
 *
 * Throws {@link asyncWait.Timeout} once `timeoutMs` elapses; without a timeout, waits forever. The
 * wait between polls respects the current context's abort signal, so e.g. Ctrl-C under
 * `OnTerminate` cancels it.
 *
 * REFACTOR:
 *
 * - Split to asyncWait taking predicate and asyncRetry returning a value or RETRY symbol
 * - Pass object to callback that can remember error and use it as cause for Timeout.
 */
export async function asyncWait(
  waitingFor: string,
  intervalMs: number,
  timeoutMs: number | undefined,
  predicate: () => boolean | Promise<boolean>,
) {
  const start = Date.now();
  for (;;) {
    const result = predicate();
    const value = result instanceof Promise ? await result : result;
    if (value) return;
    if (timeoutMs !== undefined && Date.now() - start > timeoutMs)
      throw new asyncWait.Timeout(`Timeout waiting for ${waitingFor}`);
    await abortSignalContext.setTimeoutPromise(intervalMs);
  }
}

export namespace asyncWait {
  /** Thrown by {@link asyncWait} when its timeout elapses. */
  export class Timeout extends LoggableError {
    protected static override namePrefix = "asyncWait.";
  }
}

/**
 * Queue running functions one at a time, the highest priority first.
 *
 * Functions of equal priority run in the order they were added. A function that throws rejects the
 * promise of its {@link AsyncPriorityQueue.add} call, and the queue goes on with the next one.
 *
 * NOTE: keep the queue bare-bones. Limiting concurrency, handling failures and aborting are left to
 * the caller.
 *
 * NOTE: to hand out the slots of a concurrency limit by priority, make the function only acquire a
 * slot (e.g. return a semaphore's releaser) and do the work after {@link AsyncPriorityQueue.add}
 * resolves: work done inside the function holds up the whole queue.
 */
export class AsyncPriorityQueue<T> {
  /** Functions waiting to run, by increasing priority, so that the next one to run is the last. */
  private readonly entries: PriorityQueueEntry<T>[] = [];

  /** Whether the queued functions are being run. */
  private running = false;

  /**
   * Run the function after the queued functions of higher priority, and resolve to its result.
   */
  async add(fn: () => Awaitable<T>, priority: number): Promise<T> {
    const entry: PriorityQueueEntry<T> = { fn, priority, result: Promise.withResolvers<T>() };
    // before the entries of equal priority, so that the ones added earlier still run first
    const index = binarySearchPred(this.entries, (other) => other.priority >= priority, "right");
    this.entries.splice(index, 0, entry);
    void this.run();
    return entry.result.promise;
  }

  /**
   * Run the queued functions until none is left, unless they are already being run.
   */
  private async run() {
    if (this.running) return;
    this.running = true;
    while (this.entries.length > 0) {
      const { fn, result } = this.entries.pop()!;
      try {
        result.resolve(await fn());
      } catch (err) {
        result.reject(err);
      }
    }
    this.running = false;
  }
}

/**
 * Token bucket limiting the rate of operations, each taking tokens that refill at a steady rate.
 *
 * The bucket starts full. Calls to {@link AsyncTokenBucket.acquire} are served one at a time, in the
 * order they are made, and each waits until the bucket holds the tokens it asks for. The tokens are
 * counted from the time passed since the last call rather than added by a timer.
 */
export class AsyncTokenBucket {
  /** Tokens refilled per second. */
  private readonly rate: number;

  /** Maximum number of tokens the bucket holds. */
  private readonly size: number;

  /** Tokens in the bucket at {@link AsyncTokenBucket.refilledAt}, a fraction while it refills. */
  private tokens: number;

  /** Time of the last refill, as `performance.now()` returns it. */
  private refilledAt = performance.now();

  /** Lock serving the calls to {@link AsyncTokenBucket.acquire} one at a time. */
  private readonly mutex = new Mutex();

  constructor(readonly options?: AsyncTokenBucket.Options) {
    this.rate = options?.rate ?? 1;
    this.size = options?.size ?? this.rate;
    this.tokens = this.size;
  }

  /**
   * Wait until the bucket holds the given number of tokens, and take them.
   */
  async acquire(size = 1): Promise<void> {
    assert(size <= this.size, `Can not take ${size} tokens from a bucket of ${this.size}`);
    await using _ = await this.mutex.lockFn();
    for (;;) {
      const now = performance.now();
      this.tokens = Math.min(this.size, this.tokens + ((now - this.refilledAt) / 1000) * this.rate);
      this.refilledAt = now;
      if (this.tokens >= size) break;
      await abortSignalContext.setTimeoutPromise(((size - this.tokens) / this.rate) * 1000);
    }
    this.tokens -= size;
  }

  /**
   * Make a lock function taking the given number of tokens, which disposing its handle does not
   * return.
   */
  lockFn(size = 1): LockFn {
    return async () => {
      await this.acquire(size);
      return { [Symbol.asyncDispose]: () => Promise.resolve() };
    };
  }
}

export namespace AsyncTokenBucket {
  /** Options of an {@link AsyncTokenBucket}. */
  export interface Options {
    /** Refill rate, in tokens per second, by default 1. */
    rate?: number;

    /** Initial size, burst capacity, by default same as rate */
    size?: number;
  }
}

// PRIVATE

interface CoalesceQueueEntry<T, R> {
  value: T;
  resolve: (value: R | PromiseLike<R>) => void;
  reject: (reason?: any) => void;
}

/** Function waiting in an {@link AsyncPriorityQueue}. */
interface PriorityQueueEntry<T> {
  fn: () => Awaitable<T>;
  priority: number;

  /** Promise that {@link AsyncPriorityQueue.add} returns, with the functions settling it. */
  result: PromiseWithResolvers<T>;
}
