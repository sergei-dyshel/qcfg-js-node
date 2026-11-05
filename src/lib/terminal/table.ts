// XXX: `tty-table` types declare a named `Table` export, but its ESM build exports only `default`,
// so the factory must be imported as the default export
import Table, {
  type Alignment,
  type BorderStyle,
  type CellValue,
  type ColumnOptions,
  type Formatter,
  type FormatterContext,
  type Header,
  type Options,
  type TableOptions,
  type Width,
} from "tty-table";

/**
 * DEP: a table wider than the width it is fitted to has every column shrunk in proportion, down to
 * two characters, a fixed `width` included. A column squeezed that far makes {@link Table.render}
 * throw `RangeError: Invalid count value: -1` when it is left- or right-aligned with the default
 * padding.
 */
export {
  Table,
  type Alignment,
  type BorderStyle,
  type CellValue,
  type ColumnOptions,
  type Formatter,
  type FormatterContext,
  type Header,
  type Options,
  type TableOptions,
  type Width,
};
