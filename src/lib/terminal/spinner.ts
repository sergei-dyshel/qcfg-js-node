import { abortSignalContext } from "../abort-signal";
import * as Ora from "./ora";

export { Ora };

export interface SpinnerOptions {
  /** Time to wait before showing the spinner (by default show immediately) */
  gracetimeMs?: number;

  /** Ora options, see {@link Ora.Options}. */
  ora?: Ora.Options;
}

/**
 * Show spinner while waiting for promise
 */
export async function waitWithSpinner<T>(
  promise: Promise<T>,
  text: string,
  options?: SpinnerOptions,
) {
  /** `discardStdin` would prevent Ctrl-C from generating SIGINT */
  const spinner = Ora.ora({ ...options?.ora, text, discardStdin: false });
  const timer = abortSignalContext.setTimeout(() => {
    spinner.start();
  }, options?.gracetimeMs ?? 0);
  try {
    return await promise;
  } finally {
    timer.close();
    spinner.stop();
  }
}
