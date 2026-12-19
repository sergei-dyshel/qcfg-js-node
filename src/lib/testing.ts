import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { assert } from "@sergei-dyshel/typescript/error";
import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { mkdir, readFile } from "node:fs/promises";
import { initCliConfig } from "./cli";
import { emptyDir, exists } from "./filesystem";
import {
  LogHandler,
  type LogHandlerOptions,
  LogLevel,
  LogLevels,
  ModuleLogger,
  registerLogHandlers,
} from "./logging";
import { withChdir } from "./process";
import { TempDirectory } from "./temp-directory";

/** Should be used by all tests */
export const logger = new ModuleLogger({ name: "test" });

const TEST_DIR = ".test";

export async function verifyFileDoesNotExist(path: string) {
  assert(!(await exists(path)), `File ${path} exists while it should not`);
}

export async function verifyFileExists(path: string) {
  assert(await exists(path), `File ${path} does not exists while it should`);
}

export async function verifyFile(path: string, text: string) {
  const currentText = await readFile(path, "utf8");
  assert(
    currentText === text,
    `File ${path} has wrong content: expected "${text}", got "${currentText}"`,
  );
}

/**
 * Run test in new temporary directory.
 *
 * Also chdir to that directory during the test.
 */
export function testInTempDir(fn: () => Awaitable<void>) {
  return async () => {
    await initCliConfig();
    await using tempDir = await TempDirectory.create();
    logger.info(`Running test in temporary directory ${tempDir.name}`);
    await withChdir(tempDir.name, fn);
  };
}

/**
 * Runs test in fixed directory ({@link TEST_DIR}) that is cleaned before the test.
 *
 * Convenient for debugging, e.g. allow having terminals open in test dir.
 */
export function testInTestDir(fn: () => Awaitable<void>) {
  return async () => {
    logger.info(`Running test in ${TEST_DIR}`);
    await mkdir(TEST_DIR, { recursive: true });
    await emptyDir(TEST_DIR);
    return withChdir(TEST_DIR, fn);
  };
}

export function testConfigureLogging(options?: LogHandlerOptions) {
  const envLevel = process.env["QCFG_TEST_LOG_LEVEL"];
  const logLevel = envLevel ? LogLevels.fromString(envLevel) : LogLevel.WARN;
  registerLogHandlers(new LogHandler(deepMerge({ level: logLevel }, options)));
}

/** Git identity used by tests, see {@link testConfigureGit}. */
export const TEST_GIT_USER_NAME = "Test Tester";
export const TEST_GIT_USER_EMAIL = "tester@test.com";

/**
 * Isolate git from the developer's environment. Must be called by every test running git.
 */
export function testConfigureGit() {
  process.env["GIT_CONFIG_GLOBAL"] = "/dev/null";
  process.env["GIT_CONFIG_NOSYSTEM"] = "1";
  process.env["GIT_AUTHOR_NAME"] = TEST_GIT_USER_NAME;
  process.env["GIT_AUTHOR_EMAIL"] = TEST_GIT_USER_EMAIL;
  process.env["GIT_COMMITTER_NAME"] = TEST_GIT_USER_NAME;
  process.env["GIT_COMMITTER_EMAIL"] = TEST_GIT_USER_EMAIL;
}

export function testInDir(fn: () => Awaitable<void>) {
  const useTestDir = process.env["QCFG_TEST_USE_TEST_DIR"] === "1";
  const testFunc = useTestDir ? testInTestDir : testInTempDir;
  return testFunc(fn);
}
