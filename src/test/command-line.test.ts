import { assertDeepEqual } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { parseDateRange, useUTCzone } from "../lib/command-line";

useUTCzone();

function date(year: number, month: number, day: number, hour = 0, minute = 0, second = 0) {
  return new Date(year, month - 1, day, hour, minute, second);
}

void suite("command-line", () => {
  void test("parse date range", () => {
    const now = date(2024, 8, 10, 14, 30, 40);

    assertDeepEqual(parseDateRange("2024-08-01.", undefined, { now }), {
      start: date(2024, 8, 1),
      end: now,
    });

    assertDeepEqual(parseDateRange("2024-08-01.1", "2024-08-01.2:3", { now, roundEnd: true }), {
      start: date(2024, 8, 1, 1, 0, 0),
      end: date(2024, 8, 1, 2, 3, 59),
    });

    // day larger then current, default to previous month
    assertDeepEqual(parseDateRange("12.", undefined, { now }), {
      start: date(2024, 7, 12),
      end: now,
    });

    // hour larger then current, default to previous day
    assertDeepEqual(parseDateRange("15", "16", { now, roundEnd: true }), {
      start: date(2024, 8, 9, 15),
      end: date(2024, 8, 9, 16, 59, 59),
    });

    // month given without year and later than current, default to previous year
    assertDeepEqual(parseDateRange("08-12", undefined, { now }), {
      start: date(2023, 8, 12),
      end: now,
    });

    // full date given, kept even when later than current
    assertDeepEqual(parseDateRange("2024-08-10 15", undefined, { now }), {
      start: date(2024, 8, 10, 15),
      end: now,
    });
  });
});
