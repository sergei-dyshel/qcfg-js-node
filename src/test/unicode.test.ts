import { assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import {
  OffsetConverter,
  OffsetIndex,
  utf16ToUtf8Offset,
  utf8ToUtf16Offset,
  type TextChange,
} from "../lib/unicode";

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

/** ASCII units of a random text. */
const ASCII_UNITS = ["a", "b", " ", "\n", "\u{7F}"];

/**
 * Non-ASCII units of a random text: 2-byte and 3-byte characters, an emoji, the halves of another.
 *
 * The halves pair up when they land next to each other and are lone surrogates otherwise.
 */
const NON_ASCII_UNITS = [
  "\u{80}",
  "é",
  "\u{7FF}",
  "\u{800}",
  "漢",
  "\u{FFFF}",
  "😃",
  "\u{D83D}",
  "\u{DE00}",
];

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

  void suite("OffsetIndex", () => {
    void test("every boundary in both directions", () => {
      const index = new OffsetIndex(TEXT);
      for (const [bytes, units] of BOUNDARIES) {
        assertDeepEqual(index.toUtf16(bytes), units);
        assertDeepEqual(index.toUtf8(units), bytes);
      }
      assertDeepEqual([index.utf16Length, index.byteLength], [9, 15]);
    });

    void test("offset inside a character or outside the text", () => {
      const index = new OffsetIndex(TEXT);
      assertThrows(() => index.toUtf16(2), /inside a character/);
      assertThrows(() => index.toUtf8(2), /inside a surrogate pair/);
      assertThrows(() => index.toUtf16(16), /is outside/);
      assertThrows(() => index.toUtf8(10), /is outside/);
    });

    void test("text given as bytes", () => {
      const index = new OffsetIndex(Buffer.from(TEXT));
      assertDeepEqual(index.toUtf16(10), 6);
      assertDeepEqual(index.toUtf8(6), 10);
      assertSameConversions(new OffsetIndex(Buffer.from("plain")), "plain");
    });

    void test("random texts agree with the converter", () => {
      const random = new Random(1 /* seed */);
      for (let i = 0; i < 300; i++) {
        const text = random.text(80 /* maxLength */);
        assertSameConversions(new OffsetIndex(text), text);
        // encoding replaces a lone surrogate with U+FFFD, so the index describes the decoded text
        const bytes = Buffer.from(text);
        assertSameConversions(new OffsetIndex(bytes), bytes.toString());
      }
    });

    void test("random edits agree with the converter", () => {
      const random = new Random(2 /* seed */);
      for (let i = 0; i < 150; i++) {
        let text = random.text(40 /* maxLength */);
        const index = new OffsetIndex(text);
        for (let j = 0; j < 10; j++) {
          const change = random.change(text);
          text =
            text.slice(0, change.rangeOffset) +
            change.text +
            text.slice(change.rangeOffset + change.rangeLength);
          index.applyChange(change);
          assertSameConversions(index, text);
        }
      }
    });

    void test("ASCII text gains and loses its only non-ASCII character", () => {
      const index = new OffsetIndex("abc");
      index.applyChange({ rangeOffset: 1, rangeLength: 0, text: "é" });
      assertSameConversions(index, "aébc");
      index.applyChange({ rangeOffset: 1, rangeLength: 1, text: "" });
      assertSameConversions(index, "abc");
    });

    void test("edit splitting and joining a surrogate pair", () => {
      const index = new OffsetIndex("a😀b");
      // the high surrogate left alone takes the 3 bytes of U+FFFD
      index.applyChange({ rangeOffset: 2, rangeLength: 1, text: "" });
      assertSameConversions(index, "a\u{D83D}b");
      index.applyChange({ rangeOffset: 2, rangeLength: 0, text: "\u{DE00}" });
      assertSameConversions(index, "a😀b");
    });

    void test("change outside the text", () => {
      const index = new OffsetIndex(TEXT);
      assertThrows(
        () => index.applyChange({ rangeOffset: 8, rangeLength: 2, text: "" }),
        /is outside/,
      );
      assertThrows(
        () => index.applyChange({ rangeOffset: -1, rangeLength: 0, text: "" }),
        /not a range/,
      );
    });
  });
});

// PRIVATE

/**
 * Assert that the index converts every offset of the text as the cursor-based converter does.
 *
 * Both directions are checked, with failures on the same offsets, and so are the text's lengths.
 */
function assertSameConversions(index: OffsetIndex, text: string): void {
  const converter = new OffsetConverter(text);
  const byteLength = Buffer.byteLength(text);
  assertDeepEqual([index.utf16Length, index.byteLength], [text.length, byteLength]);
  for (let offset = 0; offset <= text.length; offset++) {
    assertDeepEqual(
      attempt(() => index.toUtf8(offset)),
      attempt(() => converter.toUtf8(offset)),
    );
  }
  for (let offset = 0; offset <= byteLength; offset++) {
    assertDeepEqual(
      attempt(() => index.toUtf16(offset)),
      attempt(() => converter.toUtf16(offset)),
    );
  }
}

/**
 * Return the result of the conversion, or the message of the assertion it fails.
 */
function attempt(convert: () => number): number | string {
  try {
    return convert();
  } catch (err) {
    return (err as Error).message;
  }
}

/** Deterministic generator of texts and changes, so that a failing case recurs on every run. */
class Random {
  constructor(private seed: number) {}

  /**
   * Return a number from 0 up to, but excluding, 1.
   */
  next(): number {
    // the linear congruential generator of glibc, on 32 bits
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
    return this.seed / 2 ** 32;
  }

  /** Return an integer from 0 up to, but excluding, the limit. */
  int(limit: number): number {
    return Math.floor(this.next() * limit);
  }

  /**
   * Return a text of up to the length in characters, with a share of non-ASCII ones per text.
   */
  text(maxLength: number): string {
    const length = this.int(maxLength + 1);
    const asciiShare = this.next();
    let text = "";
    for (let i = 0; i < length; i++) {
      const units = this.next() < asciiShare ? ASCII_UNITS : NON_ASCII_UNITS;
      text += units[this.int(units.length)];
    }
    return text;
  }

  /**
   * Return a change of a random range of the text, deleting it or replacing it with a random text.
   */
  change(text: string): TextChange {
    const rangeOffset = this.int(text.length + 1);
    const rangeLength = this.int(text.length - rangeOffset + 1);
    return {
      rangeOffset,
      rangeLength,
      text: this.next() < 0.2 ? "" : this.text(40 /* maxLength */),
    };
  }
}
