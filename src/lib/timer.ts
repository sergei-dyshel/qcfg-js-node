/**
 * @module timer
 *
 * Wrappers for `setInterval` and `setTimeout` that support restarting
 * and disposal interfaces.
 */

import { assertNotNull } from "@sergei-dyshel/typescript/error";
import { clearTimeout, setTimeout } from "node:timers";

abstract class Timer {
  protected timeout?: NodeJS.Timeout;

  protected abstract clearImpl(): void;

  protected abstract startImpl(): void;

  constructor(
    public callback?: () => void,
    public delay?: number,
  ) {}

  start(callback?: () => void, delay?: number) {
    if (callback) this.callback = callback;
    if (delay !== undefined) this.delay = delay;

    assertNotNull(this.callback, "Must provide timer callback at least once");
    assertNotNull(this.delay, "Must provide timer delay at least once");

    this.clear();
    this.startImpl();
  }

  clear() {
    if (this.timeout) this.clearImpl();
    this.timeout = undefined;
  }

  get isSet() {
    return this.timeout !== undefined;
  }

  dispose() {
    this.clear();
  }

  [Symbol.dispose]() {
    this.clear();
  }
}

export class TimeoutTimer extends Timer {
  protected override startImpl() {
    this.timeout = setTimeout(this.callback!, this.delay);
  }

  protected override clearImpl() {
    clearTimeout(this.timeout);
  }
}

export class IntervalTimer extends Timer {
  protected override startImpl() {
    this.timeout = setInterval(this.callback!, this.delay);
  }

  protected override clearImpl() {
    clearInterval(this.timeout);
  }
}
