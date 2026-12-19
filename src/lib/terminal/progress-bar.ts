/**
 * @file Terminal progress bars, built on `cli-progress`.
 *
 *   Wraps the `cli-progress` multi-bar container with typed payloads and disposal, and provides a
 *   helper that runs a callback while a progress bar is shown, routing its log output above the
 *   bars so that it does not garble them. See https://www.npmjs.com/package/cli-progress.
 */

import {
  MultiBar as CliMultiBar,
  type SingleBar as CliSingleBar,
  type Options,
  Presets,
} from "cli-progress";
import type { WriteStream } from "node:tty";
import { StdioContext } from "../stdio";
import { LineBufferedTransform } from "../stream";

export { Presets as BarPresets };

/**
 * Container of progress bars rendered together, one line each, at the bottom of the terminal.
 *
 * The constructor takes the `cli-progress` options and an optional preset (one of `BarPresets`);
 * both apply to every bar of the container. `T` is the type of the payload whose fields the
 * `format` option references as `{name}` placeholders. Bars render only when the output stream is a
 * terminal, unless the `noTTYOutput` option is set. Disposing the container stops it.
 *
 * See https://www.npmjs.com/package/cli-progress.
 */
export class MultiBar<T extends object = object> extends CliMultiBar implements Disposable {
  /**
   * Add a bar to the container and start it, with `total` as its 100% value.
   *
   * `barOptions` override the container's options for this bar only, and should be limited to its
   * format: options such as the terminal or the update scheduling are shared by the container.
   */
  override create<P extends object>(
    total: number,
    startValue: number,
    payload?: P,
    barOptions?: Options,
  ): SingleBar<P>;
  override create(
    total: number,
    startValue: number,
    payload?: T,
    barOptions?: Options,
  ): SingleBar<T>;
  override create(
    total: number,
    startValue: number,
    payload?: object,
    barOptions?: Options,
  ): SingleBar {
    const singleBar = super.create(total, startValue, payload, barOptions) as SingleBar;
    return singleBar;
  }

  /** Stop the container, as `stop` does. */
  [Symbol.dispose]() {
    this.stop();
  }
}

/**
 * One bar of a {@link MultiBar}, with a payload typed as `T`.
 *
 * Its total (100% value) can be changed at any time with `setTotal`, e.g. as more work is
 * discovered; the next redraw renders the bar against the new total.
 */
export interface SingleBar<T extends object = object> extends CliSingleBar {
  /** Set the current value, and merge `payload` into the bar's payload. */
  update(current: number, payload?: T): void;
  /** Merge `payload` into the bar's payload, keeping the current value. */
  update(payload: T): void;
  /** (Re)start the bar with the given total and start value. */
  start(total: number, startValue: number, payload?: T): void;
}

/**
 * Run `callback` while `bar` is shown, then stop the bar.
 *
 * Output written through {@link StdioContext} (loggers and subprocesses, e.g.) is routed above the
 * bars while `callback` runs, instead of being interleaved with them. Without a bar, `callback`
 * just runs.
 */
export async function withProgressBar<M extends object, T>(
  bar: MultiBar<M> | undefined,
  callback: () => Promise<T>,
) {
  return bar
    ? StdioContext.run(await progressBarLog(bar), async () => {
        try {
          return await callback();
        } finally {
          bar.update(); // update to flush logging buffer
          bar.stop();
        }
      })
    : await callback();
}

/**
 * Streams that send each line written to the terminal through `bar.log`, so it prints above the
 * bars; streams not connected to a terminal are left as they are.
 */
async function progressBarLog<M extends object>(bar: MultiBar<M>): Promise<StdioContext.Streams> {
  const wrapAnsi = await import("wrap-ansi");
  const logTransform = (stream: WriteStream) => {
    const [numColumns, _] = stream.getWindowSize();
    return new LineBufferedTransform(
      (line) => {
        // see https://github.com/npkgz/cli-progress/issues/142
        const wrappedLine = wrapAnsi.default(line, numColumns, { hard: true, trim: false }) + "\n";
        bar.log(wrappedLine);
        return line;
      },
      {
        forceEndingEOL: true,
      },
    );
  };
  const current = StdioContext.get();
  return {
    stdout:
      current.stdout === process.stdout && process.stdout.isTTY
        ? logTransform(process.stdout)
        : current.stdout,
    stderr:
      current.stderr === process.stderr && process.stderr.isTTY
        ? logTransform(process.stderr)
        : current.stderr,
  };
}
