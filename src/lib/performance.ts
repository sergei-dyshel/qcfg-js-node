/**
 * @file Timing of function and method calls, with a duration histogram per call site.
 *
 *   A wrapped function or a decorated method records the duration of each call in a histogram named
 *   after it. The histograms are logged on demand, and an observer logs each call as it finishes.
 */

import { assert, assertNotNull } from "@sergei-dyshel/typescript/error";
import type { AnyFunction } from "@sergei-dyshel/typescript/types";
import {
  createHistogram,
  performance,
  PerformanceObserver,
  type RecordableHistogram,
} from "node:perf_hooks";
import { ModuleLogger } from "./logging";

const logger = new ModuleLogger();

/** Histograms of call durations, keyed by function name or `Class.method`. */
const histograms: Record<string, RecordableHistogram> = {};

/**
 * Wrap the function so that the duration of each call is recorded in a histogram named after it.
 *
 * NOTE: pass a named function rather than an inline arrow function, with a name no other timed
 * function has.
 */
export function perfTimerify<T extends AnyFunction>(fn: T): T {
  const func = fn as Function;
  const histogram = createNamedHistogram(func.name);
  return performance.timerify(fn, { histogram });
}

/**
 * Decorate a method so that the duration of each call is recorded in a histogram named
 * `Class.method`.
 */
export function perfTimerifyMethod(
  target: object,
  property: string,
  descriptor?: PropertyDescriptor,
) {
  assertNotNull(descriptor);
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const func = descriptor.value;
  assert(typeof func === "function");
  const className = target.constructor.name;
  const methodName = property;
  const histogram = createNamedHistogram(`${className}.${methodName}`);
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  descriptor.value = performance.timerify(func, {
    histogram,
  });
}

/**
 * Start logging the duration of every call of a wrapped function or decorated method.
 */
export function startPerfObserver() {
  logger.info("Starting performance observer");
  const obs = new PerformanceObserver((list) => {
    const entry = list.getEntries()[0];
    logger.debug(`Function "${entry.name}" took ${entry.duration.toFixed(2)} ms`);
  });
  obs.observe({ entryTypes: ["function"] });
}

/**
 * Log the call count and the duration percentiles of every histogram that has recorded a call.
 */
export function dumpPerfHistograms() {
  for (const name in histograms) {
    const histogram = histograms[name];
    if (histogram.count === 0) continue;
    const data = Object.entries({
      count: histogram.count,
      avg: histogram.mean,
      min: histogram.min,
      p50: histogram.percentile(50),
      p90: histogram.percentile(90),
      p99: histogram.percentile(99),
      p100: histogram.max,
    } as const)
      .map(([key, value]) =>
        key === "count" ? `${key} ${value}` : `${key} ${(value / 1000000).toFixed(2)} ms`,
      )
      .join(", ");
    logger.info(`${name}: ${data}`);
  }
}

/**
 * Clear every histogram, keeping the wrapped functions and decorated methods timed.
 */
export function resetPerfHistograms() {
  for (const histogram of Object.values(histograms)) {
    histogram.reset();
  }
}

// PRIVATE

/**
 * Create and register the histogram of the given name, which must be non-empty and not taken.
 */
function createNamedHistogram(name: string) {
  // an arrow function passed inline has an empty name, and a second registration of a name would
  // replace the histogram of the first, so either would lose calls from the dump
  assert(name !== "", "A timed function must be named");
  assert(!Object.hasOwn(histograms, name), `A histogram named "${name}" already exists`);
  const histogram = createHistogram();
  histograms[name] = histogram;
  return histogram;
}
