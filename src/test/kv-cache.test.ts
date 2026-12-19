import {
  assert,
  assertDeepEqual,
  AssertionError,
  assertRejects,
} from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { FileCache } from "../file-cache";
import { KVCache } from "../lib/kv-cache";
import { randomAlphaNumChars } from "../lib/random";
import { SqliteCache } from "../lib/sqlite";
import { testInDir } from "../lib/testing";

/** Backend of {@link KVCache} under test. */
interface Backend {
  name: string;

  /** Open a cache and add its cleanup to `stack`, storing the data on disk if `persistent`. */
  open: (stack: DisposableStack, persistent?: boolean) => KVCache;
}

const backends: Backend[] = [
  { name: "file-cache", open: () => new FileCache(process.cwd()) },
  {
    name: "sqlite",
    open: (stack, persistent) =>
      new SqliteCache(
        stack.use(new DatabaseSync(persistent ? "cache.sqlite" : ":memory:")),
        "test" /* table */,
      ),
  },
];

for (const backend of backends) {
  void suite(`kv-cache ${backend.name}`, () => {
    void test(
      "read non-existent key throws KeyDoesNotExistError",
      testInDir(async () => {
        using stack = new DisposableStack();
        const cache = backend.open(stack);
        await assertRejects(
          async () => await cache.read("nonexistent-key"),
          KVCache.KeyDoesNotExistError,
        );
      }),
    );

    void test(
      "write and read data with time",
      testInDir(async () => {
        using stack = new DisposableStack();
        const cache = backend.open(stack);
        const key = randomAlphaNumChars(12);
        const data = randomBytes(64);
        // must be truncated to whole seconds, filesystem mtime has limited precision
        const time = new Date(2026, 3, 12, 14, 30, 0);

        await cache.write(key, data, { time });
        const result = await cache.read(key);
        // the backends return different `Uint8Array` subclasses, which a strict comparison tells apart
        assertDeepEqual(Buffer.from(result.data), Buffer.from(data));
        assertDeepEqual(result.time, time);
      }),
    );

    void test(
      "write to existing key replaces data and time",
      testInDir(async () => {
        using stack = new DisposableStack();
        const cache = backend.open(stack);
        await cache.write("key", new Uint8Array([1]), { time: new Date(2026, 0, 1) });
        const data = new Uint8Array([2, 3]);
        const time = new Date(2026, 5, 1);
        await cache.write("key", data, { time });
        const result = await cache.read("key");
        assertDeepEqual(Buffer.from(result.data), Buffer.from(data));
        assertDeepEqual(result.time, time);
        assertDeepEqual(await cache.keys(), ["key"]);
      }),
    );

    void test(
      "has, keys, delete and clear",
      testInDir(async () => {
        using stack = new DisposableStack();
        const cache = backend.open(stack);
        await cache.write("a", new Uint8Array([1]));
        await cache.write("b", new Uint8Array([2]));
        await cache.write("c", new Uint8Array([3]));
        assert(await cache.has("a"));
        assert(!(await cache.has("nonexistent-key")));
        assertDeepEqual((await cache.keys()).toSorted(), ["a", "b", "c"]);

        assert(await cache.delete("b"));
        assert(!(await cache.delete("b")));
        assert(!(await cache.has("b")));
        assertDeepEqual((await cache.keys()).toSorted(), ["a", "c"]);

        assertDeepEqual(await cache.clear(), 2);
        assertDeepEqual(await cache.keys(), []);
        assert(!(await cache.has("a")));
      }),
    );

    void test(
      "clear with a date removes only older records",
      testInDir(async () => {
        using stack = new DisposableStack();
        const cache = backend.open(stack);
        // whole seconds, filesystem mtime has limited precision
        const cutoff = new Date(2026, 5, 1);
        await cache.write("older", new Uint8Array([1]), { time: new Date(2026, 0, 1) });
        await cache.write("at-cutoff", new Uint8Array([2]), { time: cutoff });
        await cache.write("newer", new Uint8Array([3]), { time: new Date(2026, 9, 1) });

        assertDeepEqual(await cache.clear(cutoff), 1);
        assertDeepEqual((await cache.keys()).toSorted(), ["at-cutoff", "newer"]);
        assert(!(await cache.has("older")));
      }),
    );

    void test(
      "data persists across reopening",
      testInDir(async () => {
        const data = randomBytes(32);
        const time = new Date(2026, 7, 20, 18, 0, 0);
        {
          using stack = new DisposableStack();
          await backend.open(stack, true /* persistent */).write("key", data, { time });
        }
        using stack = new DisposableStack();
        const result = await backend.open(stack, true /* persistent */).read("key");
        assertDeepEqual(Buffer.from(result.data), Buffer.from(data));
        assertDeepEqual(result.time, time);
      }),
    );
  });
}

void suite("kv-cache file-cache only", () => {
  void test(
    "keys that are not file names are rejected",
    testInDir(async () => {
      const cache = new FileCache(process.cwd());
      for (const key of ["", ".", "..", "a/b", "../x"]) {
        await assertRejects(async () => await cache.read(key), AssertionError);
        await assertRejects(
          async () => await cache.write(key, new Uint8Array([1])),
          AssertionError,
        );
        await assertRejects(async () => await cache.delete(key), AssertionError);
        await assertRejects(async () => await cache.has(key), AssertionError);
      }
    }),
  );
});

void suite("kv-cache sqlite only", () => {
  void test("time keeps milliseconds", async () => {
    using db = new DatabaseSync(":memory:");
    const cache = new SqliteCache(db, "test" /* table */);
    const time = new Date(2026, 3, 12, 14, 30, 0, 123);
    await cache.write("key", new Uint8Array([1]), { time });
    assertDeepEqual((await cache.read("key")).time, time);
  });

  void test("write without time uses current time", async () => {
    using db = new DatabaseSync(":memory:");
    const cache = new SqliteCache(db, "test" /* table */);
    const before = Date.now();
    await cache.write("key", new Uint8Array([1]));
    const after = Date.now();
    const time = (await cache.read("key")).time.getTime();
    assert(before <= time && time <= after, `time ${time} is outside [${before}, ${after}]`);
  });
});
