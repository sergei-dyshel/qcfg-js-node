/**
 * @file Print example terminal tables with `console-table-printer`.
 *
 *   The examples are adapted from the upstream README and documentation and cover row colors, column
 *   options, sorting/filtering, computed columns, row separators and custom borders.
 *
 *   Limitations: the library is not aware of the terminal width, so a table with long values is
 *   printed wider than the terminal and gets broken by the terminal's own line wrapping. Cell
 *   values are never truncated. Wrapping happens only in columns with an explicit `maxLen`, and
 *   only at spaces, and a longer word widens the column instead. `maxLen` also acts as the column's
 *   minimum width.
 */

import { printTable, renderTable, Table } from "console-table-printer";
import { blue, bright, underline } from "../lib/ansi-color";

const examples: Record<string, () => void> = {
  "Basic printTable": () => {
    printTable([
      { id: 1, task: "Fix login bug", priority: "High", status: "In Progress" },
      { id: 2, task: "Update documentation", priority: "Medium", status: "Done" },
      { id: 3, task: "Add unit tests", priority: "High", status: "Todo" },
    ]);
  },

  "Table instance": () => {
    const leaderboard = new Table();
    leaderboard.addRow({ rank: 1, player: "Alice", score: 1250, level: "Master" });
    leaderboard.addRow({ rank: 2, player: "Bob", score: 1180, level: "Expert" });
    leaderboard.addRows([
      { rank: 3, player: "Charlie", score: 1050, level: "Advanced" },
      { rank: 4, player: "Diana", score: 920, level: "Intermediate" },
    ]);
    leaderboard.printTable();
  },

  "Column names only": () => {
    new Table(["name", "role", "team"])
      .addRow({ name: "Alice", role: "Engineer", team: "Platform" })
      .addRow({ name: "Bob", role: "Designer" })
      .addRow({ name: "Charlie", team: "Infra" })
      .printTable();
  },

  "Colored rows": () => {
    const table = new Table();
    table.addRow({ item: "Pizza", price: 12.99, rating: "5/5" }, { color: "red" });
    table.addRow({ item: "Burger", price: 8.99, rating: "4/5" }, { color: "green" });
    table.addRow({ item: "Ramen", price: 15.99, rating: "5/5" }, { color: "yellow" });
    table.addRow({ item: "Salad", price: 6.99, rating: "3/5" }, { color: "cyan" });
    table.addRows(
      [
        { item: "Sushi", price: 18.5, rating: "5/5" },
        { item: "Tacos", price: 9.25, rating: "4/5" },
      ],
      { color: "magenta" },
    );
    table.printTable();
  },

  "Column options, title and custom colors": () => {
    const table = new Table({
      title: "Project Status",
      columns: [
        { name: "id", alignment: "left", color: "blue" },
        { name: "project", alignment: "left" },
        { name: "status", title: "Current Status" },
      ],
      colorMap: {
        urgent: "\x1b[31m",
        on_track: "\x1b[32m",
      },
    });
    table.addRow({ id: 1, project: "Website Redesign", status: "On Track" }, { color: "on_track" });
    table.addRow({ id: 2, project: "Mobile App", status: "Behind Schedule" }, { color: "urgent" });
    table.addRow({ id: 3, project: "API Integration", status: "Completed" }, { color: "green" });
    table.printTable();
  },

  "Sort, filter, disabled columns, transform and max length": () => {
    new Table({
      title: "Sales Report Q4 (growth > 10%, sorted by sales)",
      columns: [
        { name: "id" },
        { name: "region", alignment: "left", color: "blue" },
        {
          name: "sales",
          alignment: "right",
          transform: (value) => `$${Number(value).toFixed(1)}M`,
        },
        { name: "growth", title: "Growth %", transform: (value) => `+${String(value)}%` },
        { name: "notes", alignment: "left", maxLen: 25 },
      ],
      rows: [
        {
          id: 1,
          region: "North America",
          sales: 2.5,
          growth: 15,
          notes: "Strong holiday season performance",
        },
        { id: 2, region: "Europe", sales: 1.8, growth: 8, notes: "Flat" },
        {
          id: 3,
          region: "Asia Pacific",
          sales: 3.2,
          growth: 22,
          notes: "New markets opened in the region",
        },
        { id: 4, region: "Latin America", sales: 0.9, growth: 12, notes: "Recovering" },
      ],
      sort: (row1, row2) => Number(row2["sales"]) - Number(row1["sales"]),
      filter: (row) => Number(row["growth"]) > 10,
      disabledColumns: ["id"],
    }).printTable();
  },

  "Default column options": () => {
    new Table({
      defaultColumnOptions: { alignment: "center", color: "red", minLen: 12 },
      columns: [{ name: "override", alignment: "left", color: "green" }],
      rows: [
        { override: "left/green", a: "centered", b: "red" },
        { override: "custom", a: "x", b: "y" },
      ],
    }).printTable();
  },

  "Computed columns": () => {
    const table = new Table({
      columns: [{ name: "name", alignment: "left" }, { name: "score" }],
      computedColumns: [
        {
          name: "status",
          function: (row) => (Number(row["score"]) >= 60 ? "PASS" : "FAIL"),
        },
        {
          name: "student_no",
          function: (_row, index) => `Student #${index + 1}`,
        },
        {
          name: "vs_average",
          function: (row, _index, array) => {
            const avg = array.reduce((sum, r) => sum + Number(r["score"]), 0) / array.length;
            return Number(row["score"]) > avg ? "Above Average" : "Below Average";
          },
        },
      ],
    });
    table.addRows([
      { name: "Alice", score: 85 },
      { name: "Bob", score: 55 },
      { name: "Charlie", score: 70 },
      { name: "David", score: 65 },
    ]);
    table.printTable();
  },

  "Row dividers": () => {
    const table = new Table();
    table.addRow({ quarter: "Q1", sales: 1000, profit: 200 });
    table.addRow({ quarter: "Q2", sales: 1500, profit: 350 });
    table.addRow({ quarter: "Q3", sales: 1200, profit: 280 });
    table.addRow({ quarter: "Q4", sales: 2000, profit: 500 }, { separator: true });
    table.addRow({ quarter: "Total", sales: 5700, profit: 1330 }, { color: "yellow" });
    table.printTable();
  },

  "Separator between all rows": () => {
    new Table({
      rowSeparator: true,
      rows: [
        { category: "Fruits", item: "Apple", price: 1.0 },
        { category: "Fruits", item: "Banana", price: 0.5 },
        { category: "Vegetables", item: "Carrot", price: 0.3 },
      ],
    }).printTable();
  },

  "Custom border style": () => {
    const table = new Table({
      style: {
        headerTop: { left: "╔", mid: "╦", right: "╗", other: "═" },
        headerBottom: { left: "╟", mid: "╬", right: "╢", other: "═" },
        tableBottom: { left: "╚", mid: "╩", right: "╝", other: "═" },
        vertical: "║",
      },
      columns: [
        { name: "index", alignment: "left" },
        { name: "text", alignment: "right" },
        { name: "value" },
      ],
    });
    table.addRow(
      { index: 1, text: "I would like some red wine please", value: 10.212 },
      { color: "red" },
    );
    table.addRow(
      { index: 2, text: "I would like some green gemuse please", value: 20.0 },
      { color: "green" },
    );
    table.addRow(
      { index: 3, text: "I would like some gelb bananen bitte", value: 100 },
      { color: "yellow" },
    );
    table.printTable();
  },

  "Colored border": () => {
    new Table({
      style: {
        headerTop: { left: blue("╔"), mid: blue("╦"), right: blue("╗"), other: blue("═") },
        headerBottom: { left: blue("╟"), mid: blue("╬"), right: blue("╢"), other: blue("═") },
        tableBottom: { left: blue("╚"), mid: blue("╩"), right: blue("╝"), other: blue("═") },
        vertical: blue("║"),
      },
      rows: [
        { hob: "ball", foo: "fox", mia: "mama" },
        { hob: "bat", foo: "fish", mia: "papa" },
      ],
    }).printTable();
  },

  "ASCII-only border": () => {
    const ascii = { left: "+", mid: "+", right: "+", other: "-" };
    new Table({
      // style is merged shallowly with the default one, so every key must be overridden
      style: {
        headerTop: ascii,
        headerBottom: { ...ascii, other: "=" },
        tableBottom: ascii,
        rowSeparator: ascii,
        vertical: "|",
      },
      rows: [
        { name: "Alice", role: "Engineer", team: "Platform" },
        { name: "Bob", role: "Designer", team: "Web" },
      ],
    })
      .addRow({ name: "Charlie", role: "Manager", team: "Infra" }, { separator: true })
      .addRow({ name: "Total", role: "", team: "3" })
      .printTable();
  },

  Borderless: () => {
    const blank = { left: "", mid: "", right: "", other: "" };
    // blank horizontal borders are still rendered as empty lines
    new Table({
      style: {
        headerTop: blank,
        headerBottom: blank,
        tableBottom: blank,
        rowSeparator: blank,
        vertical: "",
      },
      columns: [
        { name: "name", alignment: "left" },
        { name: "role", alignment: "left" },
        { name: "age" },
      ],
      rows: [
        { name: "Alice", role: "Engineer", age: 31 },
        { name: "Bob", role: "Designer", age: 27 },
        { name: "Charlie", role: "Manager", age: 45 },
      ],
    }).printTable();
  },

  "Emojis and special characters": () => {
    new Table({
      charLength: { "👋": 2, "😅": 2 },
      rows: [
        { greeting: "👋 hello", mood: "😅 nervous" },
        { greeting: "Привет", mood: "спокойный" },
        { greeting: "こんにちは", mood: "元気" },
      ],
    }).printTable();
  },

  "Disabled colors": () => {
    const table = new Table({ shouldDisableColors: true });
    table.addRow({ level: "error", message: "Not colored" }, { color: "red" });
    table.addRow({ level: "info", message: "Also not colored" }, { color: "green" });
    table.printTable();
  },

  "Render to string": () => {
    const rendered = renderTable([
      { key: "host", value: "localhost" },
      { key: "port", value: 8080 },
    ]);
    for (const line of rendered.split("\n")) console.log(`> ${line}`);
  },

  "Clear rows": () => {
    const table = new Table().addRow({ a: 1, b: 2 }).addRow({ a: 3, b: 4 });
    table.clearRows().addRow({ a: 5, b: 6 });
    table.printTable();
  },
};

for (const [name, example] of Object.entries(examples)) {
  console.log(bright(underline(name)));
  example();
  console.log();
}
