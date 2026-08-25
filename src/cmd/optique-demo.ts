/**
 * @file Showcase of optique parser features, not a real tool.
 *
 *   Serves purely as a demo, so it deliberately stays outside the monorepo conventions: it imports
 *   optique directly instead of going through the proxy module, spells out the program metadata and
 *   run options by hand instead of using the shared helper, and must not import anything else from
 *   this repository. Keeping it self-contained is the point — every optique feature it demonstrates
 *   stays visible in this one file instead of being hidden behind a wrapper.
 */

import { merge, object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { multiple, optional, withDefault } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { argument, command, constant, negatableFlag, option } from "@optique/core/primitives";
import type { Program } from "@optique/core/program";
import { choice, integer, string } from "@optique/core/valueparser";
import { path, run } from "@optique/run";
import { basename } from "node:path";

// Reusable option groups
const globalOptions = object("Global Options", {
  config: optional(option("-c", "--config", path({ mustExist: true }))),
  verbose: option("-v", "--verbose"),
  quiet: option("-q", "--quiet"),
});

const buildOptions = object("Build Options", {
  watch: option("-w", "--watch"),
  minify: option("--minify"),
  sourcemap: withDefault(option("--sourcemap", choice(["inline", "external", "none"])), "external"),
  outDir: withDefault(option("--out-dir", path()), "./dist"),
});

// Complete CLI parser
const cli = merge(
  globalOptions,
  object("Commands", {
    command: or(
      // Build command
      command(
        "build",
        merge(
          object({ action: constant("build") }),
          buildOptions,
          object({
            entry: multiple(
              argument(path({ mustExist: true }), { description: message`Path to file to build` }),
              { min: 1 },
            ),
            target: withDefault(
              option("--target", choice(["es2015", "es2018", "es2022", "esnext"])),
              "es2018",
            ),
          }),
        ),
        {
          brief: message`Compile the code`,
          description: message`Run all the compilation tools`,
        },
      ),

      // Dev command
      command(
        "dev",
        merge(
          object({ action: constant("dev") }),
          buildOptions,
          object({
            port: withDefault(
              option("-p", "--port", integer({ min: 1, max: 0xffff }), {
                description: message`Port number`,
              }),
              3000,
            ),
            host: withDefault(
              option("--host", string(), { description: message`Hostname to connect to` }),
              "localhost",
            ),
            open: option("--open", { description: message`Open server` }),
            // boolean flag with `--no-` version
            log: optional(
              negatableFlag(
                { positive: ["-l", "--log"], negative: "--no-log" },
                { description: message`Log to file` },
              ),
            ),
          }),
        ),
      ),

      // Test command
      command(
        "test",
        object({
          action: constant("test"),
          watch: option("-w", "--watch"),
          coverage: option("--coverage"),
          pattern: optional(option("--pattern", string())),
          timeout: withDefault(option("--timeout", integer({ min: 1 })), 5000),
        }),
      ),

      // Subcommands
      command(
        "config",
        object("Commands", {
          command: or(
            command(
              "get",
              object({
                action: constant("get"),
                key: argument(string({ metavar: "KEY" })),
                format: option("-f", "--format", choice(["json", "yaml", "plain"])),
              }),
            ),
            command(
              "set",
              object({
                action: constant("set"),
                key: argument(string({ metavar: "KEY" })),
                value: argument(string({ metavar: "VALUE" })),
                global: option("-g", "--global"),
              }),
            ),
            command(
              "list",
              object({
                action: constant("list"),
                format: option("-f", "--format", choice(["json", "yaml", "table"])),
              }),
            ),
          ),
        }),
        {},
      ),
    ),
  }),
);

type Config = InferValue<typeof cli>;

const prog: Program<"sync", Config> = {
  parser: cli,
  metadata: {
    name: basename(process.argv[1]),
    version: "1.0.0",
    brief: message`A modern build tool for JavaScript projects`,
  },
};

function main() {
  // Run with comprehensive configuration
  const config: Config = run(prog, {
    help: "both", // Both --help and help command
    version: prog.metadata.version, // Enable version display
    completion: "command",
    aboveError: "usage", // Show usage on errors
    // colors are not good with my themes
    colors: false, // Colored output
  });

  console.log(config);
}

main();
