// import type { StricliAutoCompleteContext } from "@stricli/auto-complete";
// import { buildInstallCommand, buildUninstallCommand } from "@stricli/auto-complete";
import type { CommandContext } from "@stricli/core";
import { buildApplication, buildCommand, buildRouteMap, numberParser, run } from "@stricli/core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const name = "my-app";
const description = "Stricli command line application";
const version = "0.0.0";

interface FooCommandFlags {
  item: string;
  level?: "info" | "warn" | "error";
  quiet?: boolean;
  verbose?: number;
  id: number[];
}

function foo(this: LocalContext, flags: FooCommandFlags) {
  console.log(`foo flags: ${JSON.stringify(flags)}`);
}

export const fooCommand = buildCommand({
  // eslint-disable-next-line @typescript-eslint/require-await
  loader: async () => foo,
  parameters: {
    flags: {
      item: {
        kind: "parsed",
        parse: String,
        brief: "Item to display",
        default: "current",
      },
      level: {
        kind: "enum",
        values: ["info", "warn", "error"],
        brief: "Logging security level",
        optional: true,
      },
      quiet: {
        kind: "boolean",
        brief: "Lowers logging level",
        optional: true,
      },
      verbose: {
        kind: "counter",
        brief: "Controls how verbose logging should be",
        optional: true,
      },
      id: {
        kind: "parsed",
        parse: numberParser,
        brief: "Set of IDs",
        variadic: true,
      },
    },
    aliases: {
      i: "item",
      l: "level",
      q: "quiet",
      v: "verbose",
    },
    positional: {
      kind: "tuple",
      parameters: [],
    },
  },
  docs: {
    brief: "Nested foo command",
  },
});

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface BarCommandFlags {}

function bar(this: LocalContext, _flags: BarCommandFlags) {
  console.log("Running bar");
}

export const barCommand = buildCommand({
  // eslint-disable-next-line @typescript-eslint/require-await
  loader: async () => bar,
  parameters: {
    positional: {
      kind: "tuple",
      parameters: [],
    },
  },
  docs: {
    brief: "Nested bar command",
  },
});

export const nestedRoutes = buildRouteMap({
  routes: {
    foo: fooCommand,
    bar: barCommand,
  },
  docs: {
    brief: "Nested commands",
  },
});

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface SubdirCommandFlags {
  // ...
}

function subdir(this: LocalContext, _flags: SubdirCommandFlags) {
  console.log("running subdir");
}

export const subdirCommand = buildCommand({
  // eslint-disable-next-line @typescript-eslint/require-await
  loader: async () => subdir,
  parameters: {
    positional: {
      kind: "tuple",
      parameters: [],
    },
  },
  docs: {
    brief: "Command in subdirectory",
  },
});

export interface LocalContext extends CommandContext /* , StricliAutoCompleteContext */ {
  readonly process: NodeJS.Process;
  os: typeof os;
  fs: typeof fs;
  path: typeof path;
  // ...
}

export function buildContext(process: NodeJS.Process): LocalContext {
  return {
    process,
    os,
    fs,
    path,
  };
}

const routes = buildRouteMap({
  routes: {
    subdir: subdirCommand,
    nested: nestedRoutes,
    /// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    // install: buildInstallCommand("my-app", { bash: "__my-app_bash_complete" }),
    /// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    // uninstall: buildUninstallCommand("my-app", { bash: true }),
  },
  docs: {
    brief: description,
    hideRoute: {
      // install: true,
      // uninstall: true,
    },
  },
});

export const app = buildApplication(routes, {
  name,
  versionInfo: {
    currentVersion: version,
  },
  scanner: {
    // all arguments after '--' are positional
    allowArgumentEscapeSequence: true,
    caseStyle: "allow-kebab-for-camel",
  },
  documentation: {
    disableAnsiColor: true,
  },
});

async function main() {
  await run(app, process.argv.slice(2), buildContext(process));
}

void main();
