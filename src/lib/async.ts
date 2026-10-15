import { fail, LoggableError } from "@sergei-dyshel/typescript/error";
import { clearTimeout, setTimeout } from "timers";
import { abortSignalContext } from "./abort-signal";

export async function waitForever() {
  async function internal() {
    await abortSignalContext.setTimeoutPromise(10 * 1000); // 10 seconds
    await internal();
  }
  await internal();
  fail("Should never get here");
}

export class AsyncRequestCoalescer<T, R> {
  private readonly queue: Entry<T, R>[] = [];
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
      entries.forEach((entry, i) => entry.resolve(results[i]));
    } catch (err) {
      entries.forEach((entry) => entry.reject(err));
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

interface Entry<T, R> {
  value: T;
  resolve: (value: R | PromiseLike<R>) => void;
  reject: (reason?: any) => void;
}
