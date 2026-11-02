/**
 * @file Glob expansion and glob-pattern matching of file names.
 *
 *   Kept apart from the filesystem helpers because `glob` is a CommonJS package and `minimatch` has
 *   an impure top level, so esbuild bundles both into every consumer of the module that imports
 *   them, used or not.
 */

import glob from "glob";
import { minimatch, type MinimatchOptions } from "minimatch";
import { promisify } from "node:util";

export const globSync = glob.sync;

export const globAsync: (pattern: string, options?: glob.IOptions) => Promise<string[]> =
  promisify(glob);

/** Test a filename against a glob pattern. */
export function fileMatch(filename: string, pattern: string, options?: MinimatchOptions): boolean {
  return minimatch(filename, pattern, options);
}
