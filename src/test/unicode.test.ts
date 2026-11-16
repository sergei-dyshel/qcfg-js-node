import { assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { OffsetConverter, utf16ToUtf8Offset, utf8ToUtf16Offset } from "../lib/unicode";

/** Text whose emoji take 4 UTF-8 bytes and 2 UTF-16 code units each. */
const TEXT = "a😀b😃😄c";

/** Byte and UTF-16 offsets of every character boundary in {@link TEXT}. */
const BOUNDARIES = [
  [0, 0],
  [1, 1],
  [5, 3],
  [6, 4],
  [10, 6],
  [14, 8],
  [15, 9],
] as const;

void suite("unicode", () => {
  void test("UTF-8 to UTF-16 at every boundary", () => {
    for (const [bytes, units] of BOUNDARIES) assertDeepEqual(utf8ToUtf16Offset(TEXT, bytes), units);
  });

  void test("UTF-16 to UTF-8 at every boundary", () => {
    for (const [bytes, units] of BOUNDARIES) assertDeepEqual(utf16ToUtf8Offset(TEXT, units), bytes);
  });

  void test("one converter in any order", () => {
    const converter = new OffsetConverter(TEXT);
    // jump back and forth, alternating the direction of conversion
    for (const [i, [bytes, units]] of [4, 1, 6, 2, 0, 5, 3].map((j) => BOUNDARIES[j]).entries()) {
      if (i % 2 === 0) assertDeepEqual(converter.toUtf16(bytes), units);
      else assertDeepEqual(converter.toUtf8(units), bytes);
    }
  });

  void test("text given as bytes", () => {
    const bytes = Buffer.from(TEXT);
    assertDeepEqual(utf8ToUtf16Offset(bytes, 10), 6);
    assertDeepEqual(utf16ToUtf8Offset(bytes, 6), 10);
  });

  void test("offset inside a character", () => {
    assertThrows(() => utf8ToUtf16Offset(TEXT, 2), /inside a character/);
    assertThrows(() => utf16ToUtf8Offset(TEXT, 2), /inside a surrogate pair/);
  });

  void test("offset outside the text", () => {
    for (const offset of [-1, 16, 1.5])
      assertThrows(() => utf8ToUtf16Offset(TEXT, offset), /is outside/);
    assertThrows(() => utf16ToUtf8Offset(TEXT, 10), /is outside/);
  });
});
