/**
 * @file Conversion of offsets in a text between UTF-8 bytes and UTF-16 code units.
 *
 *   A JavaScript string is indexed by UTF-16 code units, while tools that work on encoded text, such
 *   as tree-sitter, report offsets in UTF-8 bytes. The cursor-based converter serves offsets that
 *   arrive in order over a short text. The index serves offsets in any order over a text of
 *   megabytes with few non-ASCII characters, and follows the edits of the text.
 */

import { assert, fail } from "@sergei-dyshel/typescript/error";
import { isAscii as isAsciiBytes } from "node:buffer";

/**
 * Replacement of a range of a text, in UTF-16 code units.
 *
 * The fields are those of VSCode's `TextDocumentContentChangeEvent`, so a change of a document
 * change event is applied as is.
 */
export interface TextChange {
  /** UTF-16 offset of the replaced range. */
  readonly rangeOffset: number;

  /** Length of the replaced range in UTF-16 code units. */
  readonly rangeLength: number;

  /** Text that replaces the range. */
  readonly text: string;
}

/** Convert one UTF-8 byte offset in the text to a UTF-16 offset. */
export function utf8ToUtf16Offset(text: string | Buffer, byteOffset: number): number {
  return new OffsetConverter(text).toUtf16(byteOffset);
}

/** Convert one UTF-16 offset in the text to a UTF-8 byte offset. */
export function utf16ToUtf8Offset(text: string | Buffer, utf16Offset: number): number {
  return new OffsetConverter(text).toUtf8(utf16Offset);
}

/**
 * Mapping of the offsets of one text between UTF-8 bytes and UTF-16 code units.
 *
 * The mapping checks every offset against the length of the text and answers at once for a
 * pure-ASCII text, where an offset is the same in both units. Only offsets in a text with non-ASCII
 * characters reach the conversion of the subclass.
 *
 * NOTE: an offset must fall on a character boundary, otherwise the conversion fails an assertion.
 */
export abstract class OffsetMapping {
  /** Create the mapping of a text of the given lengths. */
  protected constructor(
    protected utf16Count: number,
    protected byteCount: number,
  ) {}

  /** Number of UTF-16 code units of the text. */
  get utf16Length(): number {
    return this.utf16Count;
  }

  /** Number of UTF-8 bytes of the text. */
  get byteLength(): number {
    return this.byteCount;
  }

  /**
   * Convert a UTF-8 byte offset to a UTF-16 offset.
   */
  toUtf16(byteOffset: number): number {
    OffsetMapping.assertOffset(byteOffset, this.byteCount);
    if (this.isAscii) return byteOffset;
    return (
      this.nonAsciiToUtf16(byteOffset) ?? fail(`Byte offset ${byteOffset} is inside a character`)
    );
  }

  /**
   * Convert a UTF-16 offset to a UTF-8 byte offset.
   */
  toUtf8(utf16Offset: number): number {
    OffsetMapping.assertOffset(utf16Offset, this.utf16Count);
    if (this.isAscii) return utf16Offset;
    return (
      this.nonAsciiToUtf8(utf16Offset) ??
      fail(`UTF-16 offset ${utf16Offset} is inside a surrogate pair`)
    );
  }

  /** Whether the text is pure ASCII, since every other character takes more bytes than units. */
  protected get isAscii(): boolean {
    return this.byteCount === this.utf16Count;
  }

  /** Convert a byte offset in a text with non-ASCII characters, `undefined` inside a character. */
  protected abstract nonAsciiToUtf16(byteOffset: number): number | undefined;

  /** Convert a UTF-16 offset in a text with non-ASCII characters, `undefined` inside a pair. */
  protected abstract nonAsciiToUtf8(utf16Offset: number): number | undefined;

  /**
   * Assert that the offset is an integer from 0 up to the length, both included.
   */
  protected static assertOffset(offset: number, length: number): void {
    // the message is built only on failure, since conversions run in hot loops
    if (!(Number.isSafeInteger(offset) && offset >= 0 && offset <= length)) {
      fail(`Offset ${offset} is outside 0..${length}`);
    }
  }
}

/**
 * Converter of offsets in one text between UTF-8 bytes and UTF-16 code units.
 *
 * The converter keeps one position that is known in both units. Each conversion decodes or encodes
 * only the text between that position and the requested offset, and moves the position there.
 * Converting offsets in ascending order, such as the submatches of a ripgrep match, therefore takes
 * time linear in the length of the text, as in the `RipgrepParser` of VSCode.
 */
export class OffsetConverter extends OffsetMapping {
  private readonly text: string;
  private readonly bytes: Buffer;

  /** Byte offset of the position known in both units. */
  private byteOffset = 0;

  /** UTF-16 offset of the position known in both units. */
  private utf16Offset = 0;

  /**
   * Create a converter for the text, given as a string or as valid UTF-8 bytes.
   */
  constructor(textOrBytes: string | Buffer) {
    const text = typeof textOrBytes === "string" ? textOrBytes : textOrBytes.toString("utf8");
    const bytes = typeof textOrBytes === "string" ? Buffer.from(textOrBytes, "utf8") : textOrBytes;
    super(text.length, bytes.length);
    this.text = text;
    this.bytes = bytes;
  }

  protected override nonAsciiToUtf16(byteOffset: number): number | undefined {
    // a byte of the form 10xxxxxx continues a character, and past the end `undefined & 0xc0` is 0
    if ((this.bytes[byteOffset] & 0xc0) === 0x80) return undefined;
    if (byteOffset >= this.byteOffset) {
      this.utf16Offset += this.bytes.toString("utf8", this.byteOffset, byteOffset).length;
    } else {
      this.utf16Offset -= this.bytes.toString("utf8", byteOffset, this.byteOffset).length;
    }
    this.byteOffset = byteOffset;
    return this.utf16Offset;
  }

  protected override nonAsciiToUtf8(utf16Offset: number): number | undefined {
    if (
      // eslint-disable-next-line unicorn/prefer-code-point -- a surrogate is a single UTF-16 code unit
      isLowSurrogate(this.text.charCodeAt(utf16Offset)) &&
      // eslint-disable-next-line unicorn/prefer-code-point -- a surrogate is a single UTF-16 code unit
      isHighSurrogate(this.text.charCodeAt(utf16Offset - 1))
    ) {
      return undefined;
    }
    if (utf16Offset >= this.utf16Offset) {
      this.byteOffset += Buffer.byteLength(this.text.slice(this.utf16Offset, utf16Offset), "utf8");
    } else {
      this.byteOffset -= Buffer.byteLength(this.text.slice(utf16Offset, this.utf16Offset), "utf8");
    }
    this.utf16Offset = utf16Offset;
    return this.byteOffset;
  }
}

/**
 * Index of the non-ASCII characters of one text, for conversions in any order and across edits.
 *
 * The index keeps no copy of the text. It records each non-ASCII character as its UTF-16 offset,
 * its byte offset and its code point, in one typed array. Every unit between two such characters is
 * ASCII, so a conversion is a binary search for the last character before the offset and an
 * addition. A pure-ASCII text, detected in one pass over it, has no characters to record and costs
 * nothing beyond its two lengths.
 *
 * NOTE: the index suits a text with few non-ASCII characters. Every one takes 12 bytes. An edit
 * shifts every character after it, about 2 ms per edit in 5 MB of CJK text.
 */
export class OffsetIndex extends OffsetMapping {
  /** Number of array entries per character: its UTF-16 offset, its byte offset, its code point. */
  private static readonly STRIDE = 3;

  /** Position of the code point in the entries of a character. */
  private static readonly CODE_POINT = 2;

  /** Regex of one non-ASCII UTF-16 code unit, matched from the position `lastIndex` sets. */
  // eslint-disable-next-line unicorn/prefer-unicode-code-point-escapes -- the `u` flag would match code points instead of UTF-16 code units
  private static readonly NON_ASCII_RE = /[\u0080-\uFFFF]/g;

  /** Array of an index without characters, replaced on the first growth. */
  private static readonly NO_CHARS = new Uint32Array(0);

  /** {@link OffsetIndex.STRIDE} entries per recorded character, in the order of the text. */
  private chars = OffsetIndex.NO_CHARS;

  /** Number of recorded characters. */
  private charCount = 0;

  /**
   * Create an index of the text, given as a string or as valid UTF-8 bytes.
   */
  constructor(textOrBytes: string | Buffer) {
    let text: string | undefined;
    if (typeof textOrBytes === "string") text = textOrBytes;
    // a pure-ASCII Buffer, which `isAsciiBytes` tells much faster than decoding, is not decoded
    else if (!isAsciiBytes(textOrBytes)) text = textOrBytes.toString("utf8");
    super(text?.length ?? textOrBytes.length, Buffer.byteLength(textOrBytes, "utf8"));
    if (text === undefined || this.isAscii) return;
    const { NON_ASCII_RE: re, STRIDE, CODE_POINT } = OffsetIndex;
    // `position` is the first unit not scanned yet and `bytePosition` its byte offset
    let position = 0;
    let bytePosition = 0;
    // `test` creates no match object, and the match of the one unit ends at `lastIndex`
    for (re.lastIndex = 0; re.test(text); re.lastIndex = position) {
      const start = re.lastIndex - 1;
      const codePoint = text.codePointAt(start)!;
      bytePosition += start - position;
      this.reserve(this.charCount + 1);
      const base = this.charCount++ * STRIDE;
      this.chars[base + Unit.UTF16] = start;
      this.chars[base + Unit.UTF8] = bytePosition;
      this.chars[base + CODE_POINT] = codePoint;
      position = start + OffsetIndex.sizeOf(codePoint, Unit.UTF16);
      bytePosition += OffsetIndex.sizeOf(codePoint, Unit.UTF8);
    }
  }

  /**
   * Replace a range of the text, updating the index without a rescan of the text.
   *
   * The characters that overlap the range or touch it are rebuilt from their code points together
   * with the new text, since the edit may pair or unpair the surrogates at its ends. The characters
   * after the range are shifted. The range may split a surrogate pair, as VSCode's API allows. The
   * half that remains is then a lone surrogate, which takes the 3 bytes of U+FFFD, as it does in
   * `Buffer.from`.
   *
   * NOTE: convert the offsets of the old text, such as the range's own byte offsets, before the
   * call, since afterwards the index describes the new text. VSCode lists the changes of one event
   * from the end of the document to its start, so they are applied in array order.
   */
  applyChange(change: TextChange): void {
    const { rangeOffset: start, rangeLength, text } = change;
    const end = start + rangeLength;
    assert(
      Number.isSafeInteger(start) &&
        Number.isSafeInteger(rangeLength) &&
        start >= 0 &&
        rangeLength >= 0,
      `Range ${start}..${end} is not a range`,
    );
    OffsetMapping.assertOffset(end, this.utf16Count);
    const { STRIDE } = OffsetIndex;
    // characters from `first` up to `stop` overlap the range or touch it
    const first = this.countChars((i) => this.charEnd(i) < start);
    const stop = this.countChars((i) => this.charStart(i, Unit.UTF16) <= end);
    const regionStart = first < stop ? Math.min(this.charStart(first, Unit.UTF16), start) : start;
    const regionEnd = first < stop ? Math.max(this.charEnd(stop - 1), end) : end;
    // only the first and the last of them can extend past the range
    const region = new OffsetIndex(
      this.charText(first, regionStart, start) + text + this.charText(stop - 1, end, regionEnd),
    );
    // the region's ends lie on character boundaries, so they convert
    const regionByteStart = this.toUtf8(regionStart);
    const utf16Delta = region.utf16Count - (regionEnd - regionStart);
    const byteDelta = region.byteCount - (this.toUtf8(regionEnd) - regionByteStart);
    const added = region.charCount;
    const newCount = this.charCount - (stop - first) + added;
    this.reserve(newCount);
    this.chars.copyWithin((first + added) * STRIDE, stop * STRIDE, this.charCount * STRIDE);
    this.chars.set(region.chars.subarray(0, added * STRIDE), first * STRIDE);
    this.shift(first, first + added, regionStart, regionByteStart);
    // OPTIMIZE: in dense text this loop takes most of an edit, which a pending shift would avoid
    this.shift(first + added, newCount, utf16Delta, byteDelta);
    this.charCount = newCount;
    this.utf16Count += utf16Delta;
    this.byteCount += byteDelta;
  }

  protected override nonAsciiToUtf16(byteOffset: number): number | undefined {
    return this.convert(byteOffset, Unit.UTF8, Unit.UTF16);
  }

  protected override nonAsciiToUtf8(utf16Offset: number): number | undefined {
    return this.convert(utf16Offset, Unit.UTF16, Unit.UTF8);
  }

  /**
   * Convert an offset from one unit to the other, `undefined` when it is inside a character.
   */
  private convert(offset: number, from: Unit, to: Unit): number | undefined {
    // the last character starting at or before the offset, followed only by ASCII units up to it
    const i = this.countChars((j) => this.charStart(j, from) <= offset) - 1;
    if (i < 0) return offset;
    const delta = offset - this.charStart(i, from);
    if (delta === 0) return this.charStart(i, to);
    const codePoint = this.codePointOf(i);
    const fromSize = OffsetIndex.sizeOf(codePoint, from);
    if (delta < fromSize) return undefined;
    return this.charStart(i, to) + OffsetIndex.sizeOf(codePoint, to) + (delta - fromSize);
  }

  /** Return the offset of the character in the unit. */
  private charStart(i: number, unit: Unit): number {
    return this.chars[i * OffsetIndex.STRIDE + unit];
  }

  /** Return the code point of the character. */
  private codePointOf(i: number): number {
    return this.chars[i * OffsetIndex.STRIDE + OffsetIndex.CODE_POINT];
  }

  /** Return the UTF-16 offset right after the character. */
  private charEnd(i: number): number {
    return this.charStart(i, Unit.UTF16) + OffsetIndex.sizeOf(this.codePointOf(i), Unit.UTF16);
  }

  /**
   * Return the units of the character between two UTF-16 offsets, none when the range is empty.
   */
  private charText(i: number, from: number, to: number): string {
    if (from >= to) return "";
    const start = this.charStart(i, Unit.UTF16);
    return String.fromCodePoint(this.codePointOf(i)).slice(from - start, to - start);
  }

  /**
   * Count the characters, from the first, that satisfy the test, which holds for a prefix of them.
   */
  private countChars(test: (i: number) => boolean): number {
    let low = 0;
    let high = this.charCount;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (test(middle)) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /**
   * Add to the offsets of the characters from `from` up to `to` in both units.
   */
  private shift(from: number, to: number, utf16Delta: number, byteDelta: number): void {
    const { STRIDE } = OffsetIndex;
    for (let i = from; i < to; i++) {
      this.chars[i * STRIDE + Unit.UTF16] += utf16Delta;
      this.chars[i * STRIDE + Unit.UTF8] += byteDelta;
    }
  }

  /**
   * Grow the array so that it holds at least the number of characters, doubling its capacity.
   */
  private reserve(count: number): void {
    const { STRIDE } = OffsetIndex;
    if (count * STRIDE <= this.chars.length) return;
    const grown = new Uint32Array(Math.max(count, 2 * (this.chars.length / STRIDE), 8) * STRIDE);
    grown.set(this.chars);
    this.chars = grown;
  }

  /**
   * Return the size of the non-ASCII code point in the unit, taking U+FFFD for a lone surrogate.
   */
  private static sizeOf(codePoint: number, unit: Unit): number {
    switch (unit) {
      case Unit.UTF16:
        return codePoint < 0x10000 ? 1 : 2;
      case Unit.UTF8:
        return codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
    }
  }
}

// PRIVATE

/** Unit of an offset, and the position of the offset in the entries of a recorded character. */
enum Unit {
  /** UTF-16 code units. */
  UTF16 = 0,

  /** UTF-8 bytes. */
  UTF8 = 1,
}

/** Whether the UTF-16 code unit is the first of a surrogate pair. */
function isHighSurrogate(charCode: number): boolean {
  return charCode >= 0xd800 && charCode <= 0xdbff;
}

/** Whether the UTF-16 code unit is the second of a surrogate pair. */
function isLowSurrogate(charCode: number): boolean {
  return charCode >= 0xdc00 && charCode <= 0xdfff;
}
