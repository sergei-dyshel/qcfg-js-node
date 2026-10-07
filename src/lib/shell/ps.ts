/**
 * @file Wrapper for the `ps` process-status command.
 */

import { Subprocess } from "../subprocess-ns";

/** A running process, as reported by {@link ps}. */
export interface PsProcess {
  pid: number;
  /** Command name (the executable name). */
  comm: string;
  /** Command line, with the arguments joined by spaces. */
  args: string;
}

/**
 * List all running processes.
 *
 * Requires the procps `ps` found on Linux: its AIX format descriptors (see
 * https://www.mankier.com/1/ps) separate the columns by tabs, so that the command name and the
 * command line, both of which may contain spaces, can be split apart.
 */
export async function ps(): Promise<PsProcess[]> {
  // `-ww` keeps long values from being truncated to the terminal width
  const result = await Subprocess.run(["ps", "-A", "-ww", "--no-headers", "-o", "%p\t%c\t%a"], {
    stdout: "pipe",
    stderr: "pipe",
    check: true,
  });
  const processes: PsProcess[] = [];
  for (const line of result.stdout!.split("\n")) {
    if (line === "") continue;
    // columns are padded to their width; the command line is last, so it may hold tabs itself
    const [pid, comm, ...args] = line.split("\t");
    processes.push({ pid: Number(pid), comm: comm.trimEnd(), args: args.join("\t") });
  }
  return processes;
}
