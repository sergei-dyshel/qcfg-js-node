/**
 * @file Conversion of offsets in a text between UTF-8 bytes and UTF-16 code units.
 *
 *   A JavaScript string is indexed by UTF-16 code units, while tools that work on encoded text, such
 *   as tree-sitter, report offsets in UTF-8 bytes.
 */

import { assert, fail } from "@sergei-dyshel/typescript/error";

/** Convert one UTF-8 byte offset in the text to a UTF-16 offset. */
export function utf8ToUtf16Offset(text: string | Buffer, byteOffset: number): number {
  return new OffsetConverter(text).toUtf16(byteOffset);
}

/** Convert one UTF-16 offset in the text to a UTF-8 byte offset. */
export function utf16ToUtf8Offset(text: string | Buffer, utf16Offset: number): number {
  return new OffsetConverter(text).toUtf8(utf16Offset);
}

/**
 * Converter of offsets in one text between UTF-8 bytes and UTF-16 code units.
 *
 * The converter keeps one position that is known in both units. Each conversion decodes or encodes
 * only the text between that position and the requested offset, and moves the position there.
 * Converting offsets in ascending order, such as the submatches of a ripgrep match, therefore takes
 * time linear in the length of the text, as in the `RipgrepParser` of VSCode.
 *
 * NOTE: an offset must fall on a character boundary, otherwise the conversion fails an assertion.
 */
export class OffsetConverter {
  private readonly text: string;
  private readonly bytes: Buffer;

  /** Whether the text is pure ASCII, so that every offset is the same in both units. */
  private readonly isAscii: boolean;

  /** Byte offset of the position known in both units. */
  private byteOffset = 0;

  /** UTF-16 offset of the position known in both units. */
  private utf16Offset = 0;

  /**
   * Create a converter for the text, given as a string or as valid UTF-8 bytes.
   */
  constructor(textOrBytes: string | Buffer) {
    if (typeof textOrBytes === "string") {
      this.text = textOrBytes;
      this.bytes = Buffer.from(textOrBytes, "utf8");
    } else {
      this.bytes = textOrBytes;
      this.text = textOrBytes.toString("utf8");
    }
    // every non-ASCII character takes more UTF-8 bytes than UTF-16 code units
    this.isAscii = this.bytes.length === this.text.length;
  }

  /**
   * Convert a UTF-8 byte offset to a UTF-16 offset.
   */
  toUtf16(byteOffset: number): number {
    assertOffset(byteOffset, this.bytes.length);
    if (this.isAscii) {
      return byteOffset;
    }
    if (isUtf8ContinuationByte(this.bytes[byteOffset])) {
      fail(`Byte offset ${byteOffset} is inside a character`);
    }
    if (byteOffset >= this.byteOffset) {
      this.utf16Offset += this.bytes.toString("utf8", this.byteOffset, byteOffset).length;
    } else {
      this.utf16Offset -= this.bytes.toString("utf8", byteOffset, this.byteOffset).length;
    }
    this.byteOffset = byteOffset;
    return this.utf16Offset;
  }

  /**
   * Convert a UTF-16 offset to a UTF-8 byte offset.
   */
  toUtf8(utf16Offset: number): number {
    assertOffset(utf16Offset, this.text.length);
    if (this.isAscii) {
      return utf16Offset;
    }
    if (
      isLowSurrogate(this.text.charCodeAt(utf16Offset)) &&
      isHighSurrogate(this.text.charCodeAt(utf16Offset - 1))
    ) {
      fail(`UTF-16 offset ${utf16Offset} is inside a surrogate pair`);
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

// PRIVATE

/** Assert that the offset is an integer from 0 up to the length, both included. */
function assertOffset(offset: number, length: number): void {
  assert(
    Number.isInteger(offset) && offset >= 0 && offset <= length,
    `Offset ${offset} is outside 0..${length}`,
  );
}

/** Whether the byte continues a multi-byte UTF-8 character, i.e. has the form 10xxxxxx. */
function isUtf8ContinuationByte(byte: number | undefined): boolean {
  return byte !== undefined && (byte & 0xc0) === 0x80;
}

/** Whether the UTF-16 code unit is the first of a surrogate pair. */
function isHighSurrogate(charCode: number): boolean {
  return charCode >= 0xd800 && charCode <= 0xdbff;
}

/** Whether the UTF-16 code unit is the second of a surrogate pair. */
function isLowSurrogate(charCode: number): boolean {
  return charCode >= 0xdc00 && charCode <= 0xdfff;
}
