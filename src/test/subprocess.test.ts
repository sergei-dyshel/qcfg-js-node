import { assert, assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { Writable } from "node:stream";
import { setTimeout } from "node:timers/promises";
import { fileSize } from "../lib/filesystem";
import { StdioContext } from "../lib/stdio";
import { Subprocess } from "../lib/subprocess-ns";
import { testInDir } from "../lib/testing";

const prefixOutErr = {
  stdout: (s: string) => `[stdout] ${s}`,
  stderr: (s: string) => `[stderr] ${s}`,
};

/** Bytes each stream receives from {@link LARGE_OUTPUT_COMMAND}. */
const LARGE_OUTPUT_SIZE = 100 * 1024 * 1024;

/** Byte written by {@link LARGE_OUTPUT_COMMAND} to stdout, so stream mix-ups are detectable. */
const STDOUT_BYTE = "o";
/** Byte written by {@link LARGE_OUTPUT_COMMAND} to stderr, so stream mix-ups are detectable. */
const STDERR_BYTE = "e";

/** Line written to stdout by the small-output commands. */
const STDOUT_LINE = "out1\n";
/** Line written to stderr by the small-output commands. */
const STDERR_LINE = "err1\n";

/** Shell command writing {@link STDOUT_LINE} to stdout and {@link STDERR_LINE} to stderr. */
const SMALL_OUTPUT_COMMAND = `printf '${STDOUT_LINE}' && printf '${STDERR_LINE}' >&2`;

/** File names used by the {@link Subprocess.FileOutput} tests. */
const OUTPUT_FILE = "output.txt";
const STDOUT_FILE = "stdout.txt";
const STDERR_FILE = "stderr.txt";

/** Shell snippet writing `size` copies of `byte` to fd 1. */
// eslint-disable-next-line unicorn/no-unnecessary-parameters -- each call states the size next to the byte
function repeatByte(byte: string, size: number) {
  return `head -c ${size} /dev/zero | tr '\\0' '${byte}'`;
}

/**
 * Shell command writing {@link LARGE_OUTPUT_SIZE} bytes to stdout and to stderr in parallel, each
 * stream filled with its own distinct byte.
 */
const LARGE_OUTPUT_COMMAND =
  `${repeatByte(STDOUT_BYTE, LARGE_OUTPUT_SIZE)} & ` +
  `${repeatByte(STDERR_BYTE, LARGE_OUTPUT_SIZE)} >&2 & ` +
  "wait";

/** Assert that `buffer` is exactly `size` copies of `byte`. */
function assertFilledWith(buffer: Buffer | undefined, byte: string, size: number) {
  assert(buffer !== undefined, "buffer is undefined");
  assertDeepEqual(buffer.length, size);
  // Buffer.equals is a memcmp; a JS-level per-byte loop is orders of magnitude slower
  assert(buffer.equals(Buffer.alloc(size, byte)), `buffer is not all '${byte}'`);
}

/** Assert that the file at `path` is exactly `size` copies of `byte`. */
// eslint-disable-next-line unicorn/no-unnecessary-parameters -- each call states the size next to the byte
async function assertFileFilledWith(path: string, byte: string, size: number) {
  assertFilledWith(await readFile(path), byte, size);
}

/** Assert that the file at `path` has exactly the given text contents. */
async function assertFile(path: string, contents: string) {
  assertDeepEqual(await readFile(path, "utf8"), contents);
}

void suite("subprocess", () => {
  void test("run inherit stdout/stderr", async () =>
    StdioContext.runWithTransform(prefixOutErr, async () => {
      const result = await Subprocess.run(
        "echo 'this should be printed to stdout' && echo 'this should be printed to stderr' >&2",
        {
          check: true,
          shell: true,
        },
      );
      assertDeepEqual(result.stdout, undefined);
      assertDeepEqual(result.stderr, undefined);
    }));

  void test("run pipe stdout", async () => {
    const stdoutMsg = "captured stdout";
    const result = await Subprocess.run(["echo", "-n", stdoutMsg], {
      stdout: "pipe",
      check: true,
    });
    assertDeepEqual(result.stdout, stdoutMsg);
    assertDeepEqual(result.stderr, undefined);
  });

  void test("run pipe stdout and stderr, large output", async () => {
    const result = await Subprocess.run(LARGE_OUTPUT_COMMAND, {
      shell: true,
      stdout: "pipe",
      stderr: "pipe",
      check: true,
    });
    assertFilledWith(result.stdoutBuffer, STDOUT_BYTE, LARGE_OUTPUT_SIZE);
    assertFilledWith(result.stderrBuffer, STDERR_BYTE, LARGE_OUTPUT_SIZE);
  });

  void test("run inherit stdout and redirect stderr to stdout", async () => {
    const stdoutMsg = "captured stdout";
    const stderrMsg = "captured stderr";
    const result = await Subprocess.run(`echo ${stdoutMsg} && sleep 1 && echo ${stderrMsg} >&2`, {
      stderr: "stdout",
      shell: true,
      check: true,
    });
    assertDeepEqual(result.stdout, undefined);
    assertDeepEqual(result.stderr, undefined);
  });

  void test("run pipe stdout and redirect stderr to stdout", async () => {
    const stdoutMsg = "captured stdout";
    const stderrMsg = "captured stderr";
    const result = await Subprocess.run(`echo ${stdoutMsg} && sleep 1 && echo ${stderrMsg} >&2`, {
      stdout: "pipe",
      stderr: "stdout",
      shell: true,
      check: true,
    });
    assertDeepEqual(result.stdout, `${stdoutMsg}\n${stderrMsg}\n`);
    assertDeepEqual(result.stderr, undefined);
  });

  void test("run pipe stdout and redirect stderr to stdout, large output", async () => {
    const result = await Subprocess.run(LARGE_OUTPUT_COMMAND, {
      shell: true,
      stdout: "pipe",
      stderr: "stdout",
      check: true,
    });
    assertDeepEqual(result.stdoutBuffer?.length, 2 * LARGE_OUTPUT_SIZE);
    assertDeepEqual(result.stderr, undefined);
  });

  void test("run with a stream as stdout finishes after the stream received all output", async () => {
    /**
     * The stream holds back the first chunk until after the child has exited, which keeps the pipe
     * paused, so the second chunk is still in the pipe when the child exits. The child writes the
     * second chunk only once the first one reached the stream, so the two never arrive together.
     */
    const received: string[] = [];
    let release: (() => void) | undefined;
    const stream = new Writable({
      highWaterMark: 1,
      write(chunk: Buffer, _encoding, callback) {
        received.push(chunk.toString());
        if (received.length > 1) {
          callback();
          return;
        }
        promise.child.stdin!.write("\n");
        release = callback;
      },
    });
    const promise = Subprocess.run("printf first && read line && printf second", {
      shell: true,
      stdin: "pipe",
      stdout: stream,
      check: true,
    });
    promise.child.once("exit", () => setImmediate(() => release?.()));
    await promise;
    assertDeepEqual(received.join(""), "firstsecond");
  });

  void test("run multi-element argv with shell=true rejects (DEP0190)", () => {
    assertThrows(() => Subprocess.run(["echo", "hello"], { shell: true }), /DEP0190/);
  });

  void test(
    "run with FileOutput stdout and stderr redirected to stdout",
    testInDir(async () => {
      const result = await Subprocess.run(`${SMALL_OUTPUT_COMMAND} && echo out2 && exit 3`, {
        shell: true,
        stdout: new Subprocess.FileOutput(OUTPUT_FILE),
        stderr: "stdout",
      });
      assertDeepEqual(result.exitCode, 3);
      assertDeepEqual(result.stdout, undefined);
      assertDeepEqual(result.stderr, undefined);
      await assertFile(OUTPUT_FILE, `${STDOUT_LINE}${STDERR_LINE}out2\n`);
    }),
  );

  void test(
    "run with FileOutput stdout and stderr redirected to stdout, large output",
    testInDir(async () => {
      const result = await Subprocess.run(LARGE_OUTPUT_COMMAND, {
        shell: true,
        stdout: new Subprocess.FileOutput(OUTPUT_FILE),
        stderr: "stdout",
        check: true,
      });
      assertDeepEqual(result.stdoutBuffer, undefined);
      assertDeepEqual(result.stderrBuffer, undefined);
      assertDeepEqual(await fileSize(OUTPUT_FILE), 2 * LARGE_OUTPUT_SIZE);
    }),
  );

  void test(
    "run with FileOutput stdout and piped stderr",
    testInDir(async () => {
      const result = await Subprocess.run(SMALL_OUTPUT_COMMAND, {
        shell: true,
        stdout: new Subprocess.FileOutput(OUTPUT_FILE),
        stderr: "pipe",
        check: true,
      });
      assertDeepEqual(result.stdout, undefined);
      assertDeepEqual(result.stderr, STDERR_LINE);
      await assertFile(OUTPUT_FILE, STDOUT_LINE);
    }),
  );

  void test(
    "run with FileOutput stdout and piped stderr, large output",
    testInDir(async () => {
      const result = await Subprocess.run(LARGE_OUTPUT_COMMAND, {
        shell: true,
        stdout: new Subprocess.FileOutput(OUTPUT_FILE),
        stderr: "pipe",
        check: true,
      });
      assertDeepEqual(result.stdoutBuffer, undefined);
      assertFilledWith(result.stderrBuffer, STDERR_BYTE, LARGE_OUTPUT_SIZE);
      await assertFileFilledWith(OUTPUT_FILE, STDOUT_BYTE, LARGE_OUTPUT_SIZE);
    }),
  );

  void test(
    "run with piped stdout and FileOutput stderr",
    testInDir(async () => {
      const result = await Subprocess.run(SMALL_OUTPUT_COMMAND, {
        shell: true,
        stdout: "pipe",
        stderr: new Subprocess.FileOutput(OUTPUT_FILE),
        check: true,
      });
      assertDeepEqual(result.stdout, STDOUT_LINE);
      assertDeepEqual(result.stderr, undefined);
      await assertFile(OUTPUT_FILE, STDERR_LINE);
    }),
  );

  void test(
    "run with piped stdout and FileOutput stderr, large output",
    testInDir(async () => {
      const result = await Subprocess.run(LARGE_OUTPUT_COMMAND, {
        shell: true,
        stdout: "pipe",
        stderr: new Subprocess.FileOutput(OUTPUT_FILE),
        check: true,
      });
      assertFilledWith(result.stdoutBuffer, STDOUT_BYTE, LARGE_OUTPUT_SIZE);
      assertDeepEqual(result.stderrBuffer, undefined);
      await assertFileFilledWith(OUTPUT_FILE, STDERR_BYTE, LARGE_OUTPUT_SIZE);
    }),
  );

  void test(
    "run with FileOutput stdout and FileOutput stderr",
    testInDir(async () => {
      const result = await Subprocess.run(SMALL_OUTPUT_COMMAND, {
        shell: true,
        stdout: new Subprocess.FileOutput(STDOUT_FILE),
        stderr: new Subprocess.FileOutput(STDERR_FILE),
        check: true,
      });
      assertDeepEqual(result.stdout, undefined);
      assertDeepEqual(result.stderr, undefined);
      await assertFile(STDOUT_FILE, STDOUT_LINE);
      await assertFile(STDERR_FILE, STDERR_LINE);
    }),
  );

  void test(
    "run with FileOutput stdout and FileOutput stderr, large output",
    testInDir(async () => {
      const result = await Subprocess.run(LARGE_OUTPUT_COMMAND, {
        shell: true,
        stdout: new Subprocess.FileOutput(STDOUT_FILE),
        stderr: new Subprocess.FileOutput(STDERR_FILE),
        check: true,
      });
      assertDeepEqual(result.stdoutBuffer, undefined);
      assertDeepEqual(result.stderrBuffer, undefined);
      await assertFileFilledWith(STDOUT_FILE, STDOUT_BYTE, LARGE_OUTPUT_SIZE);
      await assertFileFilledWith(STDERR_FILE, STDERR_BYTE, LARGE_OUTPUT_SIZE);
    }),
  );

  void test(
    "run with FileOutput flushes the file when the command is killed",
    testInDir(async () => {
      // The child writes everything, then blocks forever; killing it must still leave a complete
      // file behind, since the descriptor belongs to the child and the data never passes through
      // us. `exec` makes the shell become the sleep, so the signal reaches the process holding the
      // file open rather than an `sh` parent that would leave the sleep orphaned.
      const promise = Subprocess.run(
        `${repeatByte(STDOUT_BYTE, LARGE_OUTPUT_SIZE)}; exec sleep infinity`,
        {
          shell: true,
          stdout: new Subprocess.FileOutput(OUTPUT_FILE),
          allowedExitSignals: ["SIGTERM"],
          check: true,
        },
      );
      // grace time for the shell to finish writing before it is killed
      await setTimeout(5000);
      promise.child.kill("SIGTERM");
      const result = await promise;
      assertDeepEqual(result.signalCode, "SIGTERM");
      assertDeepEqual(result.stdoutBuffer, undefined);
      assertDeepEqual(result.stderrBuffer, undefined);
      await assertFileFilledWith(OUTPUT_FILE, STDOUT_BYTE, LARGE_OUTPUT_SIZE);
    }),
  );

  void test(
    "spawn with FileOutput",
    testInDir(async () => {
      const proc = Subprocess.spawn(SMALL_OUTPUT_COMMAND, {
        shell: true,
        stdout: new Subprocess.FileOutput(OUTPUT_FILE),
        stderr: "ignore",
      });
      // no pipe is created for a file-backed stream
      assertDeepEqual(proc.stdout, null);
      const [code] = (await once(proc, "exit")) as [number | null];
      assertDeepEqual(code, 0);
      await assertFile(OUTPUT_FILE, STDOUT_LINE);
    }),
  );
});
