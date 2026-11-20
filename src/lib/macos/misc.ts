/**
 * @file Miscellaneous macOS helpers that do not warrant a module of their own.
 */

import { LoggableError } from "@sergei-dyshel/typescript/error";
import { Subprocess } from "../subprocess-ns";

/**
 * Get the minutes since the user last touched the keyboard or mouse, from the `HIDIdleTime`
 * property of the I/O Registry.
 */
export async function idleTime(): Promise<number> {
  const result = await Subprocess.run(["ioreg", "-c", "IOHIDSystem"], {
    stdout: "pipe",
    stderr: "pipe",
    check: true,
  });
  // the property is reported in nanoseconds, e.g. `"HIDIdleTime" = 91831000`
  const match = /"HIDIdleTime" = (\d+)/.exec(result.stdout!);
  if (!match)
    throw new LoggableError("No HIDIdleTime property in ioreg output", {
      data: [{ stdout: result.stdout, stderr: result.stderr }],
    });
  return Number(match[1]) / 1e9 / 60;
}
