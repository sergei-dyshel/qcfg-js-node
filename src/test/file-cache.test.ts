import { assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { randomBytes } from "node:crypto";
import { FileCache } from "../file-cache";
import { randomAlphaNumChars } from "../lib/random";
import { testInDir } from "../lib/testing";

void suite("file-cache", () => {
  void test(
    "read non-existent key throws KeyDoesNotExistError",
    testInDir(async () => {
      const cache = new FileCache(process.cwd());
      await assertRejects(
        async () => await cache.read("nonexistent-key"),
        FileCache.KeyDoesNotExistError,
      );
    }),
  );

  void test(
    "write and read Uint8Array data with time",
    testInDir(async () => {
      const cache = new FileCache(process.cwd());
      const key = randomAlphaNumChars(12);
      const data = randomBytes(64);
      // must be truncated to whole seconds — filesystem mtime has limited precision
      const time = new Date(2026, 3, 12, 14, 30, 0);

      await cache.write(key, data, { time });
      const result = await cache.readExt(key);
      assertDeepEqual(Buffer.from(result.data), Buffer.from(data));
      assertDeepEqual(result.time, time);
    }),
  );

  void test(
    "write and read string data with encoding and time",
    testInDir(async () => {
      const cache = new FileCache(process.cwd());
      const key = randomAlphaNumChars(12);
      const data = randomAlphaNumChars(128);
      // must be truncated to whole seconds — filesystem mtime has limited precision
      const time = new Date(2026, 3, 2, 9, 15, 0);

      await cache.write(key, data, { time });
      const result = await cache.readExt(key, { encoding: "utf8" });
      assertDeepEqual(result.data, data);
      assertDeepEqual(result.time, time);
    }),
  );

  void test(
    "write Uint8Array with encoding throws",
    testInDir(async () => {
      const cache = new FileCache(process.cwd());
      await assertRejects(
        // @ts-expect-error encoding is not allowed when writing Uint8Array
        async () => await cache.write("key", new Uint8Array([1, 2, 3]), { encoding: "utf8" }),
        FileCache.WriteError,
      );
    }),
  );
});
