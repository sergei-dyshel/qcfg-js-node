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
