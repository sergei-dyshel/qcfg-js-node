/**
 * @file Benchmark of the UTF-8/UTF-16 offset mappings on texts of a few megabytes.
 *
 *   Builds three texts of about the same size: pure ASCII, ASCII with a non-ASCII character every few
 *   tens of kilobytes, and dense CJK. On each it times the construction of an {@link OffsetIndex}
 *   and an {@link OffsetConverter} from a string and from a Buffer, conversions in ascending and in
 *   random order, and one-character edits of the index. Prints one table per text.
 */

import { formatTable } from "../lib/terminal/table";
import { OffsetConverter, OffsetIndex, type OffsetMapping } from "../lib/unicode";

/** Size of each text in UTF-8 megabytes. */
const SIZE_MB = 5;

/** Distance in code units between two non-ASCII characters of the sparse text. */
const SPARSE_GAP = 50_000;

/** Number of offsets converted in each direction in ascending order, with each mapping. */
const ASCENDING_CONVERSIONS = 100_000;

/** Number of offsets converted in each direction in random order with the index. */
const RANDOM_CONVERSIONS = 100_000;

/**
 * Number of offsets converted in each direction in random order with the cursor-based converter.
 *
 * It is lower than for the index, since each conversion decodes up to the whole text.
 */
const RANDOM_CURSOR_CONVERSIONS = 200;

/** Number of one-character edits timed. */
const EDITS = 1000;

/** Row of a results table: the timed operation and the time of each mapping on it. */
interface Row {
  operation: string;
  index: string;
  converter: string;
}

const size = SIZE_MB * 1024 * 1024;
const cjkLine = "漢字".repeat(20) + "\n";
const texts = {
  ascii: "x".repeat(size),
  sparse: ("x".repeat(SPARSE_GAP - 1) + "é").repeat(Math.ceil(size / SPARSE_GAP)),
  cjk: cjkLine.repeat(Math.ceil(size / Buffer.byteLength(cjkLine))),
};

for (const [name, text] of Object.entries(texts)) {
  const bytes = Buffer.from(text);
  const index = new OffsetIndex(text);
  const converter = new OffsetConverter(text);
  const utf16Length = index.utf16Length;
  const ascendingUtf16 = Uint32Array.from({ length: ASCENDING_CONVERSIONS }, (_, i) =>
    Math.floor((i * utf16Length) / ASCENDING_CONVERSIONS),
  );
  // every offset of these texts is a character boundary, so the byte offsets come from the index
  const ascendingBytes = ascendingUtf16.map((offset) => index.toUtf8(offset));
  const randomUtf16 = Uint32Array.from({ length: RANDOM_CONVERSIONS }, () =>
    Math.floor(Math.random() * (utf16Length + 1)),
  );
  const randomBytes = randomUtf16.map((offset) => index.toUtf8(offset));
  const rows: Row[] = [
    {
      operation: "build from string, ms",
      index: ms(timeBest(() => new OffsetIndex(text))),
      converter: ms(timeBest(() => new OffsetConverter(text))),
    },
    {
      operation: "build from Buffer, ms",
      index: ms(timeBest(() => new OffsetIndex(bytes))),
      converter: ms(timeBest(() => new OffsetConverter(bytes))),
    },
    {
      operation: `${2 * ASCENDING_CONVERSIONS} conversions in order, µs each`,
      index: perCall(
        timeBest(() => convertAll(index, ascendingBytes, ascendingUtf16)),
        2 * ASCENDING_CONVERSIONS,
      ),
      converter: perCall(
        timeBest(() => convertAll(converter, ascendingBytes, ascendingUtf16)),
        2 * ASCENDING_CONVERSIONS,
      ),
    },
    {
      operation: "conversions in random order, µs each",
      index: perCall(
        timeBest(() => convertAll(index, randomBytes, randomUtf16)),
        2 * RANDOM_CONVERSIONS,
      ),
      converter: perCall(
        timeBest(
          () =>
            convertAll(
              converter,
              randomBytes.subarray(0, RANDOM_CURSOR_CONVERSIONS),
              randomUtf16.subarray(0, RANDOM_CURSOR_CONVERSIONS),
            ),
          1 /* repetitions */,
        ),
        2 * RANDOM_CURSOR_CONVERSIONS,
      ),
    },
    {
      operation: `${EDITS} edits inserting "x", µs each`,
      index: perCall(timeEdits(text, "x"), EDITS),
      converter: "",
    },
    {
      operation: `${EDITS} edits inserting "é", µs each`,
      index: perCall(timeEdits(text, "é"), EDITS),
      converter: "",
    },
  ];
  console.log(`\n${name}: ${utf16Length} code units, ${bytes.length} bytes`);
  console.log(
    formatTable(rows, [
      { header: "", value: "operation" },
      { header: "OffsetIndex", value: "index" },
      { header: "OffsetConverter", value: "converter" },
    ]),
  );
}

// PRIVATE

/**
 * Return the shortest time of the repetitions of the function, in milliseconds.
 */
function timeBest(fn: () => unknown, repetitions = 5): number {
  let best = Infinity;
  for (let i = 0; i < repetitions; i++) {
    const start = performance.now();
    fn();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

/**
 * Convert the byte offsets to UTF-16 and the UTF-16 offsets to bytes, returning the sum.
 */
function convertAll(
  mapping: OffsetMapping,
  byteOffsets: Uint32Array,
  utf16Offsets: Uint32Array,
): number {
  let sum = 0;
  for (const offset of byteOffsets) sum += mapping.toUtf16(offset);
  for (const offset of utf16Offsets) sum += mapping.toUtf8(offset);
  return sum;
}

/**
 * Return the time in milliseconds of one-character edits in the middle of the text.
 *
 * The edits insert the character at consecutive offsets.
 */
function timeEdits(text: string, character: string): number {
  const index = new OffsetIndex(text);
  const middle = Math.floor(text.length / 2);
  const start = performance.now();
  for (let i = 0; i < EDITS; i++) {
    index.applyChange({ rangeOffset: middle + i, rangeLength: 0, text: character });
  }
  return performance.now() - start;
}

/** Format milliseconds with two decimals. */
function ms(milliseconds: number): string {
  return milliseconds.toFixed(2);
}

/**
 * Format the microseconds per call with three decimals, given the total milliseconds and the calls.
 */
function perCall(milliseconds: number, calls: number): string {
  return ((milliseconds * 1000) / calls).toFixed(3);
}
