/**
 * @file Stress test for LockFile
 *
 *   Single-process variant just locks and unlocks in a loop.
 *
 *   Multi-process variant Creates N works each of them runs single-process variant and SIGKILLs it in
 *   a loop. This way we test non-trivial aspects of implementation such as dead PID detection,
 *   takeovers, in-progress detection etc.
 */

import { OnTerminate } from "@sergei-dyshel/node";
import { Yargs } from "@sergei-dyshel/node/yargs";
import { Iterator } from "@sergei-dyshel/typescript";
import { mapAsync } from "@sergei-dyshel/typescript/array";
import { randomInt } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { abortSignalContext } from "../lib/abort-signal";
import { LockFile } from "../lib/lock/lock-file";
import { LogHandler, LogLevel, LogLevels, registerLogHandlers, RootLogger } from "../lib/logging";
import { StdioContext } from "../lib/stdio";
import { Subprocess } from "../lib/subprocess-ns";

const logger = RootLogger.get();

const BASE = ".test";
const PATH = `${BASE}/lock`;
const CONFIG = `${BASE}/config.json`;

const yargsOptions = Yargs.options({
  ...Yargs.verbose,
  interval: {
    type: "number",
    alias: "i",
    default: 10,
    describe: "Interval between locking/unlocking (ms)",
  },
  timeout: { type: "number", alias: "t", default: 3000, describe: "Timeout for locking (ms)" },
  processes: { type: "number", alias: "p", default: 1, describe: "Number of processes to spawn" },
  kill: { type: "number", alias: "k", describe: "Kill process after this interval (ms)" },
});

type Options = Yargs.InferredOptionTypes<typeof yargsOptions>;

async function runWorker(args: Options) {
  for (;;) {
    await Subprocess.run([process.argv[1], "--config", CONFIG], {
      stdin: "ignore", // prevent child process catching Ctrl-C
      check: true,
      timeout: args.kill ? randomInt(args.kill) : undefined,
      killSignal: "SIGKILL",
      allowedExitSignals: ["SIGKILL"],
    });
    logger.info("Killed");
  }
}

async function runMulti(args: Options) {
  const nrProcesses = args.processes;
  args.processes = 1;
  await writeFile(CONFIG, JSON.stringify(args));

  await mapAsync(Array.from(Iterator.range(nrProcesses)), (i) =>
    StdioContext.runWithPrefix(`worker${i}\t`, () => runWorker(args)),
  );
}

async function runSingle(args: Options) {
  await using lockfile = new LockFile(PATH);
  for (;;) {
    logger.debug("Locking");
    await lockfile.lock({ timeoutMs: args.timeout });
    await abortSignalContext.setTimeoutPromise(randomInt(args.interval));

    logger.debug("Unlocking");
    await lockfile.unlock({ verify: true });

    await abortSignalContext.setTimeoutPromise(randomInt(args.interval));
  }
}
async function main() {
  const args = Yargs.create({ commands: false, completion: false })
    .options(yargsOptions)
    .config()
    .strict()
    .parseSync();

  registerLogHandlers(
    new LogHandler({ level: LogLevels.addVerbosity(LogLevel.WARN, args.verbose) }),
  );
  OnTerminate.install();

  try {
    if (args.processes > 1) {
      await runMulti(args);
    } else {
      await runSingle(args);
    }
  } catch (err) {
    if (!OnTerminate.killIfCausedBy(err)) throw err;
  }
}

void main();
