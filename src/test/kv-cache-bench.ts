/**
 * @file Benchmark of a {@link KVCache} implementation, timing its reads and writes.
 *
 *   Creates the cache in a given or a temporary directory and reads and writes records of random keys
 *   in it for a given time. At the end it logs a duration histogram for reads and one for writes.
 *   The keys and the written values come from a seeded generator. Instances that run in parallel
 *   over one directory with the same seed therefore share their keys, while each picks its own
 *   sequence of reads and writes.
 */

import { check } from "@sergei-dyshel/typescript/error";
import { createCipheriv, createHash, randomInt } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { FileCache } from "../file-cache";
import { initCliConfig } from "../lib/cli";
import { KVCache } from "../lib/kv-cache";
import { LogLevel, RootLogger } from "../lib/logging";
import { optique as opt } from "../lib/optique-ns";
import { dumpPerfHistograms, perfTimerify } from "../lib/performance";
import { type PragmaOptions, setPragmas, SqliteCache } from "../lib/sqlite";
import { TempDirectory } from "../lib/temp-directory";

// no upper case, which a case-insensitive filesystem would fold into the same file name
const KEY_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** How long a statement waits inside SQLite for another connection's lock before retrying. */
const SQLITE_BUSY_TIMEOUT_MS = 1;

/** Settings of the SQLite connection. */
const SQLITE_PRAGMAS: PragmaOptions = {
  journalMode: "wal",
  synchronous: "normal",
  cacheSizeMb: 64,
  mmapSizeMb: 256,
};

const logger = RootLogger.get();

const cli = opt.merge(
  opt.verbose(),
  opt.object({
    directory: opt.optional(
      opt.option("--directory", opt.path({ metavar: "DIR" }), {
        description: opt.dedentMessage`
          Directory of the cache, created if missing and kept after the run.
          Without it, the cache is in a temporary directory, removed at the end.`,
      }),
    ),
    seed: opt.withDefault(
      opt.option("--seed", opt.integer(), {
        description: opt.dedentMessage`
          Seed of the generated keys and values.
          Instances with the same seed share their keys.`,
      }),
      0,
    ),
    duration: opt.withDefault(
      opt.option("--duration", opt.integer({ min: 1, metavar: "SECONDS" }), {
        description: opt.message`Time to run for, in seconds.`,
      }),
      20,
    ),
    keys: opt.withDefault(
      opt.option("--keys", opt.integer({ min: 1 }), {
        description: opt.message`Number of distinct keys to read and write.`,
      }),
      1000,
    ),
    writeRatio: opt.withDefault(
      opt.option("--write-ratio", opt.float({ min: 0, max: 1 }), {
        description: opt.message`Fraction of the operations that are writes, the rest being reads.`,
      }),
      0.25,
    ),
    maxKeySize: opt.withDefault(
      opt.option("--max-key-size", opt.integer({ min: 1 }), {
        description: opt.dedentMessage`
          Maximum key size, in characters.
          Each key gets a random size from 1 up to it.`,
      }),
      128,
    ),
    maxValueSize: opt.withDefault(
      opt.option("--max-value-size", opt.integer({ min: 0, metavar: "BYTES" }), {
        description: opt.dedentMessage`
          Maximum value size, in bytes.
          Each write gets a random size from 0 up to it.`,
      }),
      4096,
    ),
    impl: opt.option("--impl", opt.choice(["file", "sqlite"], { metavar: "IMPL" }), {
      description: opt.message`Cache implementation to benchmark.`,
    }),
  }),
);

async function main() {
  const options = opt.runProgram(
    cli,
    { brief: opt.message`Benchmark reads and writes of a key-value cache` },
    { showDefault: true, showChoices: true },
  );
  opt.configureLogging(options, { baseLogLevel: LogLevel.INFO });

  try {
    await initCliConfig();

    let possibleKeys = 0;
    for (let length = 1; length <= options.maxKeySize && possibleKeys < options.keys; length++)
      possibleKeys += KEY_CHARS.length ** length;
    check(
      possibleKeys >= options.keys,
      `--max-key-size ${options.maxKeySize} allows fewer than ${options.keys} distinct keys`,
    );
    const rng = new SeededRandom(options.seed);
    const keySet = new Set<string>();
    while (keySet.size < options.keys) {
      const length = 1 + rng.int(options.maxKeySize);
      keySet.add(Array.from({ length }, () => KEY_CHARS[rng.int(KEY_CHARS.length)]).join(""));
    }
    const keys = [...keySet];

    await using stack = new AsyncDisposableStack();
    const directory = options.directory ?? stack.use(await TempDirectory.create()).name;
    await mkdir(directory, { recursive: true });
    let cache: KVCache;
    switch (options.impl) {
      case "file":
        cache = new FileCache(directory);
        break;
      case "sqlite": {
        const db = stack.use(
          new DatabaseSync(join(directory, "cache.sqlite"), { timeout: SQLITE_BUSY_TIMEOUT_MS }),
        );
        setPragmas(db, SQLITE_PRAGMAS);
        cache = new SqliteCache(db, "cache" /* table */);
        break;
      }
    }

    let misses = 0;
    const read = perfTimerify(async function read(key: string) {
      try {
        await cache.read(key);
      } catch (err) {
        if (!(err instanceof KVCache.KeyDoesNotExistError)) throw err;
        misses++;
      }
    });
    const write = perfTimerify(async function write(key: string, data: Uint8Array) {
      await cache.write(key, data);
    });

    logger.info(`Benchmarking ${options.impl} cache in ${directory}`);
    const end = Date.now() + options.duration * 1000;
    while (Date.now() < end) {
      const key = keys[randomInt(keys.length)];
      if (Math.random() < options.writeRatio)
        await write(key, rng.bytes(rng.int(options.maxValueSize + 1)));
      else await read(key);
    }

    logger.info(`Reads of a key not written yet: ${misses}`);
    dumpPerfHistograms();
  } catch (err) {
    opt.handleError(err, options);
  }
}

/** Generator of pseudo-random bytes and integers that repeats itself for the same seed. */
class SeededRandom {
  private readonly cipher: ReturnType<typeof createCipheriv>;

  constructor(seed: number) {
    // AES in counter mode turns the key derived from the seed into a stream of random bytes
    const key = createHash("sha256").update(String(seed)).digest();
    this.cipher = createCipheriv("aes-256-ctr", key, Buffer.alloc(16));
  }

  /** Return the given number of pseudo-random bytes. */
  bytes(size: number) {
    return this.cipher.update(Buffer.alloc(size));
  }

  /** Return a pseudo-random integer from 0 up to `max`, excluding it. */
  int(max: number) {
    return this.bytes(6).readUIntBE(0 /* offset */, 6 /* byteLength */) % max;
  }
}

await main();
