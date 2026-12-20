/**
 * @file Print example terminal tables with `tty-table`.
 *
 *   The examples are adapted from the upstream README and `examples` directory and cover header and
 *   footer rows, formatters, colors, border styles, padding, missing values, wide characters and
 *   fitting tables into the terminal width by wrapping or truncating cell values.
 *
 *   The terminal width is taken from `process.stdout.columns`. When stdout is not a TTY, the
 *   `COLUMNS` environment variable is used instead, falling back to 80 columns. In the fallback
 *   case the table `width` option is ignored.
 *
 *   Limitations: a table wider than the width it is fitted to has every column shrunk in proportion,
 *   fixed column widths included. A short column can shrink to a single character, which breaks its
 *   text into one character per line. Such a column makes rendering throw `RangeError: Invalid
 *   count value: -1` when it is left- or right-aligned with the default padding.
 */

// eslint-disable-next-line import-x/no-named-as-default -- the ESM build exports only `default`
import Table, { type FormatterContext } from "tty-table";
import { bright, underline } from "../lib/ansi-color";

/** Context bound to `this` when calling formatter functions. */
type FormatterThis = Pick<FormatterContext, "configure" | "resetStyle" | "style">;

const lorem =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, " +
  "sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";
const longText = [lorem, lorem, lorem].join(" ");
const longUrl = "https://example.com/" + "very/long/path/without/spaces/".repeat(4) + "index.html";

const examples: Record<string, () => void> = {
  Basic: () => {
    console.log(
      Table(
        [{ value: "name" }, { value: "score", align: "right" }],
        [
          { name: "Ada", score: 100 },
          { name: "Grace", score: 98 },
        ],
        { borderStyle: "solid" },
      ).render(),
    );
  },

  "Styles, formatters, aliases and footer": () => {
    const formatPrice = function (this: FormatterThis, value: number) {
      const str = `$${value.toFixed(2)}`;
      return this.style(str, value > 5 ? "green" : "red", "bold");
    };
    const header = [
      { value: "item", headerColor: "cyan", color: "white", align: "left", width: "20%" },
      { value: "description", width: "40%", headerColor: "magenta", color: "yellow" },
      { value: "peru_price", alias: "peru", width: "15%", formatter: formatPrice },
      { value: "us_price", alias: "usa", width: "15%", formatter: formatPrice },
      {
        value: "organic",
        alias: "vegan",
        align: "right",
        width: "10%",
        formatter: function (this: FormatterThis, value: string) {
          return value === "yes"
            ? this.style(value, "bgGreen", "black")
            : this.style(value, "bgRed", "white");
        },
      },
    ];
    const rows = [
      {
        item: "tallarin verde",
        description:
          "Peruvian version of spaghetti with pesto. Includes a thin piece of fried chicken breast",
        peru_price: 2.5,
        us_price: 15.5,
        organic: "no",
      },
      {
        item: "aji de gallina",
        description: "Heavy aji cream sauce, rice, and chicken with a halved hard-boiled egg",
        peru_price: 1.8,
        us_price: 14.5,
        organic: "yes",
      },
    ];
    const footerTotal = (column: number) =>
      function (
        this: FormatterThis,
        _value: unknown,
        _columnIndex: number,
        _rowIndex: number,
        rowData: unknown[][],
      ) {
        const total = rowData.reduce((sum, row) => sum + Number(row[column]), 0);
        return this.style(`$${total.toFixed(2)}`, "italic");
      };
    const footer = [
      "TOTAL",
      "",
      footerTotal(2),
      footerTotal(3),
      (_value: unknown, _columnIndex: number, _rowIndex: number, rowData: unknown[][]) => {
        const vegan = rowData.filter((row) => row[4] === "yes").length;
        return `${((vegan / rowData.length) * 100).toFixed(2)}%`;
      },
    ];
    console.log(
      Table(header, rows, footer, {
        borderStyle: "solid",
        borderColor: "green",
        headerAlign: "center",
        headerColor: "green",
        align: "center",
        color: "white",
        width: "80%",
      }).render(),
    );
  },

  "Arrays as rows and footer alignment": () => {
    const header = [
      { value: "Test", align: "left", headerAlign: "left", footerAlign: "right" },
      {
        value: "Score",
        align: "left",
        headerAlign: "left",
        footerAlign: "left",
        formatter: function (this: FormatterThis, value: number) {
          return this.style(String(value), value > 60 ? "green" : "red");
        },
      },
    ];
    const rows = [
      ["Performance", 64],
      ["Accessibility", 70],
      ["Best Practices", 30],
      ["SEO", 60],
      ["PWA", 100],
    ];
    const footer = [
      "Average",
      (_value: unknown, _columnIndex: number, _rowIndex: number, rowData: unknown[][]) =>
        String(Math.round(rowData.reduce((sum, row) => sum + Number(row[1]), 0) / rowData.length)),
    ];
    console.log(Table(header, rows, footer).render());
  },

  "Rows only (header is hidden automatically)": () => {
    console.log(
      Table(
        [
          ["e", "pluribus", "unum"],
          ["carpe", "diem", ""],
        ],
        { align: "left" },
      ).render(),
    );
  },

  "Hidden header": () => {
    console.log(
      Table([{ value: "column 1" }, { value: "column 2" }], [["e", "pluribus"]], {
        showHeader: false,
      }).render(),
    );
  },

  "Header only (no rows)": () => {
    console.log(Table([{ value: "col1" }, { value: "col2" }, { value: "col3" }], []).render());
  },

  "Border styles": () => {
    for (const borderStyle of ["solid", "dashed", "invisible", "none"]) {
      console.log(
        Table([{ value: "borderStyle" }, { value: "value" }], [[borderStyle, 1]], {
          borderStyle,
        }).render(),
      );
    }
  },

  "Compact (no separators between rows)": () => {
    const rows = [
      ["xxxyyyzzz", "aaaaa", "bbbbbb", "11111111"],
      ["zzzxxxyyy", "bbbbbb", "cccccc", "2222222"],
    ];
    // an empty row is rendered as a separator
    const header = [{ value: "a" }, { value: "b" }, { value: "c" }, { value: "d" }];
    console.log(Table(header, [rows[0], [], rows[1]], { compact: true }).render());
    console.log(
      Table(rows, {
        borderStyle: "none",
        compact: true,
        align: "left",
        marginTop: 0,
        marginLeft: 0,
      }).render(),
    );
  },

  "Padding and margins": () => {
    console.log(
      Table(
        [{ value: "price" }, { value: "item" }],
        [
          [1.99, "banana"],
          [2.99, "grapes"],
        ],
        {
          paddingTop: 1,
          paddingBottom: 1,
          paddingLeft: 3,
          paddingRight: 3,
          marginLeft: 8,
        },
      ).render(),
    );
  },

  "Formatter with access to the whole row": () => {
    const rows = [
      { price: 1.99, item: "banana", important: true, enabled: true },
      { price: 2.99, item: "grapes", important: false, enabled: false },
      { price: 3.49, item: "apples", important: false, enabled: true },
    ];
    const header = [
      {
        value: "price",
        formatter: function (
          this: FormatterThis,
          value: number,
          _columnIndex: number,
          rowIndex: number,
          _rowData: unknown,
          inputData: typeof rows,
        ) {
          const row = inputData[rowIndex];
          if (row.important) return this.style(String(value), "red");
          if (!row.enabled) return this.style(String(value), "gray");
          return String(value);
        },
      },
      {
        value: "item",
        color: "underline",
        formatter: function (this: FormatterThis, value: string) {
          return value === "banana" ? this.resetStyle(value) : value;
        },
      },
    ];
    console.log(Table(header, rows, { compact: true }).render());
  },

  "Missing, null and extra values": () => {
    console.log(
      Table(
        [{ value: "item" }, { value: "price" }, { value: "organic" }],
        [
          ["special sauce", 0.1, "yes"],
          [null, 1.5, "no", "extra element", "another extra element"],
          ["macaroni and cheese", 3.75],
          [0, 0, 0],
        ],
        { defaultValue: "-", compact: true },
      ).render(),
    );
    console.log(
      Table(
        [{ value: "Name" }, { value: "Email" }],
        [
          { Name: "Jane", Email: "jane@fake.com" },
          { XName: "Joel", XEmail: "joel@fake.com" },
        ],
        { errorOnNull: true, compact: true },
      ).render(),
    );
  },

  "Wide characters": () => {
    console.log(
      Table(
        [{ value: "项目" }, { value: "价格" }, { value: "有机" }],
        [
          ["汉堡包", 2.5, null],
          ["特制的酱汁", 0.1],
          ["2玉米饼, 大米和豆类, 奶酪", 9.8, ""],
          ["苹果片", 1, "yes"],
        ],
        { headerAlign: "right", compact: true },
      ).render(),
    );
  },

  "Multi-line values": () => {
    console.log(
      Table(
        [
          [
            "The use of the cli-table is deprecated.\n" +
              "Migrate over -> cli-table. Run:\n" +
              "npm un cli-table -g\n" +
              "npm i tty-table -g",
            "second\ncolumn",
          ],
        ],
        { borderColor: "yellow", align: "left" },
      ).render(),
    );
  },

  "Long values wrapped to terminal width": () => {
    // text is wrapped at spaces, a word longer than the column is broken
    console.log(
      Table(
        [
          { value: "message", align: "left" },
          { value: "url", align: "left" },
        ],
        [
          ["Short message", "https://example.com"],
          [longText, longUrl],
        ],
      ).render(),
    );
  },

  "Long values truncated to terminal width": () => {
    console.log(
      Table(
        [
          { value: "message", align: "left" },
          { value: "url", align: "left" },
        ],
        [
          ["Short message", "https://example.com"],
          [longText, longUrl],
        ],
        { truncate: "..." },
      ).render(),
    );
  },

  "Long values truncated without ellipsis": () => {
    console.log(
      Table([{ value: "message", align: "left" }], [[longText]], { truncate: true }).render(),
    );
  },

  "Truncation in single column": () => {
    // DEP: `Header` type lacks the `truncate` column option,
    // a non-inline header skips the excess property check
    const header = [
      { value: "path", align: "left", truncate: "..." },
      { value: "description", align: "left" },
    ];
    console.log(
      Table(header, [
        ["/etc/hosts", "Static table lookup for hostnames"],
        [longUrl, longText],
      ]).render(),
    );
  },

  "Table width as percentage of terminal width": () => {
    console.log(Table([{ value: "message", align: "left" }], [[lorem]], { width: "50%" }).render());
  },

  "Fixed table width": () => {
    console.log(
      Table(
        [{ value: "price" }, { value: "item" }],
        [
          [1.99, "banana"],
          [2.99, "grapes"],
        ],
        {
          width: 60,
          compact: true,
        },
      ).render(),
    );
  },

  "Percentage column widths": () => {
    console.log(
      Table(
        [
          { value: "short", alias: "Short", width: "20%" },
          { value: "medium", alias: "Medium Header", width: "30%" },
          { value: "long", alias: "A Very, Very Long Header", width: "50%" },
        ],
        [
          [
            "aaa bbb ccc",
            "aaa bbb ccc ddd eee fff ggg hhh",
            "aaa bbb ccc ddd eee fff ggg hhh iii jjj kkk lll mmm nnn ooo ppp qqq rrr sss ttt",
          ],
        ],
      ).render(),
    );
  },

  "Fixed column widths with truncation": () => {
    console.log(
      Table(
        [
          { value: "item name", width: 10 },
          { value: "price", width: 10 },
          { value: "100% organic", width: 10 },
        ],
        [
          ["chocolate cake", 4.65, "no"],
          ["pound cake", 1234567891234, "no"],
        ],
        { truncate: "...", compact: true },
      ).render(),
    );
  },

  "Per-cell options set by formatter": () => {
    const header = [
      {
        value: "item name",
        width: 10,
        formatter: function (
          this: FormatterThis,
          value: string,
          _columnIndex: number,
          rowIndex: number,
        ) {
          if (rowIndex === 1) this.configure({ truncate: false, align: "right" });
          return value;
        },
      },
    ];
    console.log(
      Table(header, [["chocolate cake"], ["jewish coffee cake"], ["birthday cake"], ["-"]], {
        truncate: "...",
      }).render(),
    );
  },
};

for (const [name, example] of Object.entries(examples)) {
  console.log(bright(underline(name)));
  example();
  console.log();
}
