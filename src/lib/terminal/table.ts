/**
 * @file Format rows of data as a terminal table.
 */

import { arraySum } from "@sergei-dyshel/typescript/array";
import stringWidth from "string-width";
// DEP: `tty-table` types declare a named `Table` export, but its ESM build exports only `default`,
// so the factory must be imported as the default export
// eslint-disable-next-line import-x/no-named-as-default -- see the DEP comment above
import Table, { type CellValue, type Header } from "tty-table";

/** Name of a row property, which is also the default column title. */
type CellKey<T> = keyof T & string;

/** Number of spaces between columns when not specified. */
const DEFAULT_GAP = 2;

/** Column of a table formatted by {@link formatTable}. */
export type ColumnSpec<T> = (
  | {
      // one variant per property, so that `formatter` takes the type of the property `value` names
      [K in CellKey<T>]: {
        /** Column title, the property name when not provided. */
        header?: string;

        /** Name of the row property that the column shows. */
        value: K;

        /** Function that formats the property value, instead of converting it to a string. */
        formatter?: (value: T[K]) => string;
      };
    }[CellKey<T>]
  | {
      /** Column title. */
      header: string;

      /** Function that formats the value of the column for a row. */
      value: (row: T) => string;
    }
) & {
  /** Width of the column values in terminal columns, used instead of the one auto-sizing computes. */
  width?: number;

  /**
   * Name of the chalk style, such as `green`, that colors the values of the column but not its
   * header.
   */
  color?: string;

  /** Whether to show the column, true by default. */
  show?: boolean;
};

/**
 * Format rows as a terminal table without borders.
 *
 * Each column is given either as the name of a row property, which is also its title, or as a
 * {@link ColumnSpec}. Values are left-aligned and padded with spaces, so that every column is
 * separated from the next one by at least the gap. The result has no leading or trailing newline.
 *
 * Without auto-sizing, a column fits its title and its longest value. When the table is wider than
 * the width it is fitted into, every column is shrunk in proportion and the values that no longer
 * fit are wrapped onto more lines.
 */
export function formatTable<T>(
  rows: readonly T[],
  columns: readonly (CellKey<T> | ColumnSpec<T>)[],
  options?: {
    /** Whether to show the header row, true by default. */
    showHeader?: boolean;

    /** Number of spaces between columns, {@link DEFAULT_GAP} by default. */
    gap?: number;

    /**
     * Fit every column but the last to its longest value and give the last one the rest of the
     * width, truncating its values with an ellipsis.
     */
    autoSize?: boolean;

    /**
     * Width in terminal columns to fit the table into.
     *
     * When not provided, the width of stderr if it is a terminal, unlimited otherwise.
     */
    columns?: number;
  },
): string {
  const specs: ColumnSpec<T>[] = columns
    .map((column): ColumnSpec<T> => (typeof column === "string" ? { value: column } : column))
    .filter((spec) => spec.show ?? true);
  const headers = specs.map(
    (spec) => spec.header ?? (typeof spec.value === "string" ? spec.value : ""),
  );
  const values = rows.map((row) =>
    specs.map((spec) => {
      // with a generic row type, a formatter no longer tells which property type it takes
      const { value, formatter } = spec as {
        value: CellKey<T> | ((row: T) => string);
        formatter?: (value: unknown) => string;
      };
      if (typeof value === "function") return value(row);
      const cell = row[value];
      if (formatter) return formatter(cell);
      return cell === undefined || cell === null ? "" : String(cell);
    }),
  );
  const showHeader = options?.showHeader ?? true;
  const gap = options?.gap ?? DEFAULT_GAP;
  const width = options?.columns ?? (process.stderr.isTTY ? process.stderr.columns : Infinity);

  // `tty-table` counts the gap after the values in the width of a column
  let widths = specs.map((spec) => (spec.width === undefined ? undefined : spec.width + gap));
  if (options?.autoSize && specs.length > 0) {
    // the gap after the longest value separates the column from the next one
    const fitted = widths
      .slice(0, -1)
      .map(
        (fixed, column) =>
          fixed ??
          Math.max(
            showHeader ? stringWidth(headers[column]) : 0,
            ...values.map((row) => stringWidth(row[column])),
          ) + gap,
      );
    /**
     * `tty-table` adds a one-column gutter to the width of every column. The last column gets no
     * minimum width: one that pushed the table past the width would make `tty-table` shrink, and so
     * truncate, every column (see the DEP note on `COLUMNS` below).
     */
    const rest = width - arraySum(fitted) - specs.length;
    widths = [...fitted, widths.at(-1) ?? (Number.isFinite(rest) ? Math.max(rest, 1) : undefined)];
  }

  return (
    Table(
      specs.map(
        (spec, column) =>
          ({ value: headers[column], width: widths[column], color: spec.color }) satisfies Header,
      ),
      values satisfies CellValue[][],
      {
        borderStyle: "none",
        compact: true,
        align: "left",
        headerAlign: "left",
        truncate: options?.autoSize ? "..." : false,
        marginTop: 0,
        marginLeft: 0,
        paddingLeft: 0,
        paddingRight: gap,
        showHeader,
        /**
         * DEP: `tty-table` fits the table into the width of stdout instead when stdout is a
         * terminal, or into the `COLUMNS` environment variable when it is set. A table wider than
         * that has every column shrunk in proportion, fixed widths included.
         */
        COLUMNS: width,
      },
    )
      .render()
      // without borders the top border still renders as an empty line, and the last row ends in \n
      .replaceAll(/^\n+|\n+$/g, "")
  );
}
