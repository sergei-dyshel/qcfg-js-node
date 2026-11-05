/**
 * @file Color terminal text with ANSI escape codes.
 *
 *   NOTE: the colorizers emit escape codes whether or not the output is a terminal, and ignore
 *   `NO_COLOR`. Check `isTTY` of the stream the text is written to before coloring it.
 */

import { strip } from "ansicolor";

export * from "ansicolor";
export * as AnsiColor from "ansicolor";
export { strip as stripAnsi };

export type ColorizeFunction = (_: string) => string;
