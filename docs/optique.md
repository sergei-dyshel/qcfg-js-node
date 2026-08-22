# Writing optique-based CLIs

Knowledge file for the [optique](https://optique.dev/) proxy module in [src/lib/optique.ts](../src/lib/optique.ts). Read this before writing or modifying any CLI that uses optique for command-line parsing.

optique is a combinator-style parser: the CLI is built by composing small parsers (`object`, `option`, `flag`, `argument`, `or`, `merge`, ...) and the options type is **inferred** from the composition (`opt.InferValue<typeof cli>`). There are no classes and no decorators — contrast with the [oclif wrapper](oclif.md). For choosing between the two frameworks, see `Choosing a CLI parsing framework` in this package's [AGENTS.md](../AGENTS.md).

**Last resort — official optique guide:** if some knowledge is missing here and cannot be deduced from the repository code, consult [optique-official.md](optique-official.md) (a snapshot of the official optique documentation). Unlike oclif, optique is used almost as-is — the proxy module only re-exports symbols and adds the `verbose`/`configureLogging` helpers — so the official guide applies directly, subject to the monorepo conventions documented in this file (proxy imports, `colors: false`, error handling).

**Never modify [optique-official.md](optique-official.md)** (unless explicitly asked to) — it is a verbatim snapshot of upstream documentation, not a place for monorepo knowledge. Any optique insight gained during a session (new gotchas, verified behaviors) belongs in **this file** instead.

Reference CLIs to copy from:

- [src/cmd/agent-hook/main.ts](../src/cmd/agent-hook/main.ts) — canonical flags-only command: `opt.verbose` + `opt.configureLogging`, optional options, choices, program setup, error handling.
- [src/cmd/gita.ts](../src/cmd/gita.ts) — nested subcommands (`gita rebase reword ...`) with `action: opt.constant(...)` discriminators and a `switch` dispatch.
- [src/cmd/proj.ts](../src/cmd/proj.ts) — many flat subcommands (14) sharing one option group, a `constant`-only branch acting as default command, wrapper subcommands using `opt.passThrough`, and verbosity-aware error formatting.
- `vscode-qcfg/src/cmd/vscode-qcfg-cli.ts` — largest optique CLI: reusable option groups shared between subcommands, `opt.or` unions of alternative option sets, per-subcommand `InferValue` types, class-based dispatch.
- [src/cmd/optique-demo.ts](../src/cmd/optique-demo.ts) — feature showcase (not a real tool): `withDefault`, `multiple`, negated boolean flags, deeply nested subcommands.

## The proxy module

Never import `@optique/core/*` or `@optique/run` directly (workspace-wide proxy rule — see root `AGENTS.md`). Import the namespace and alias it `opt`:

```ts
// inside qcfg-js-node:
import { optique as opt } from "../lib/optique-ns";
// from other packages:
import { optique as opt } from "@sergei-dyshel/node";
```

The proxy re-exports only the subset of optique actually used in the monorepo, not the whole API — its `import` + `export` block is the authoritative list. A symbol missing from `opt.` therefore means "not needed so far", not "unsupported". On top of the re-exports it adds monorepo-specific helpers:

- **`opt.verbose`** — standard repeatable `-v`/`--verbose` option group producing `{ verbose: number }` (0 when not given).
- **`opt.configureLogging(options, loggingOptions?)`** — wires `options.verbose` into the logging framework; call it immediately after `opt.run(...)`.

When a new optique symbol is needed, add it to the proxy's `import` + `export` block in `optique.ts` — do not import it directly in the consumer.

## Program boilerplate

```ts
const cli = opt.merge(
  opt.verbose,
  opt.object({
    // ...options
  }),
);

type Options = opt.InferValue<typeof cli>;

const prog: opt.Program<"sync", Options> = {
  parser: cli,
  metadata: {
    name: basename(process.argv[1]),
    version: "1.0.0",
    brief: opt.message`One-line tool description`,
  },
};

async function main() {
  const options = opt.run(prog, {
    help: "both", // both --help flag and `help` command
    version: prog.metadata.version,
    colors: false, // convention: colored output clashes with user themes
    aboveError: "usage", // show usage on parse errors
  });
  opt.configureLogging(options);

  try {
    // ...actual work
  } catch (err) {
    logger.logError(err);
    process.exitCode = 1; // graceful exit — never process.exit()
  }
}

void main();
```

Conventions baked into this snippet:

- `name: basename(process.argv[1])` — the binary is bundled, so the program name is derived from how it was invoked.
- **Always pass `colors: false`** to `opt.run`.
- **Errors**: catch in `main()`, log via `logger.logError(err)`, set `process.exitCode = 1` and return — never `process.exit()` (see root `AGENTS.md`).
- Call `initCliConfig()` (or `initCliConfigAmzn()`) inside the `try` before using config-backed lib modules.

## Declaring options

- Every user-visible description is an `opt.message` template literal: ``description: opt.message`Port number` ``.
- **Boolean option (most common)**: plain `opt.option("--remote", {...})` _without_ a value parser — `false` when absent, never fails; no `optional()` wrapper needed. Use `opt.flag` only when the flag is _required_ (parsing fails when absent) — e.g. as a member of an `opt.or` union of alternative option sets; `opt.optional(opt.flag(...))` yields `true | undefined` when "not given" must be distinguishable from `false`.
- **Negatable boolean pair** (`--log` / `--no-log`): `opt.negatableFlag({ positive: ["-l", "--log"], negative: "--no-log" }, {...})` — renders as one help entry, errors on `--log --no-log` conflict. Wrap in `optional()` or `withDefault(..., () => lazyDefault())` since it is required by itself. Note: `withDefault(option("--watch"), true)` can never be turned off — this is exactly the case for `negatableFlag`.
- **Three-way boolean** (`true` / `false` / "user didn't say"): `opt.optional(opt.negatableFlag({ positive: ["-y", "--yes"], negative: ["-n", "--no"] }, {...}))` — infers `boolean | undefined`, so the two explicit answers stay distinguishable from the absent flag. This is the shape to use when the unset case has its own behavior rather than being a synonym for `false` (e.g. `proj`'s `--yes`/`--no`: confirm, refuse, or prompt). Both spellings may be short options, and giving both still errors as a conflict.
- **Optional option**: `opt.optional(opt.option("--message", opt.string(), {...}))` — type is `string | undefined`.
- **Option with default**: `opt.withDefault(opt.option("--port", opt.integer({ min: 1, max: 0xffff })), 3000)`.
- **Value parsers**: `opt.string({ metavar: "COMMIT" })`, `opt.integer({ min: 1 })`, `opt.choice(["a", "b"])` (infers the literal union automatically — no `as const` needed), `opt.path({ mustExist: true })`. `metavar` sets the placeholder in help.
- **Positional argument**: `opt.argument(opt.string({ metavar: "FILE" }), {...})`; repeatable via `opt.multiple(..., { min: 1 })`.
- **Named groups**: `opt.object("Build Options", {...})` — the string becomes a section header in help output.

## Subcommands: discriminated unions

There is no subcommand registry — subcommands are ordinary parsers combined with `opt.or`, each carrying a literal discriminator via `opt.constant`:

```ts
const rewordCmd = opt.command(
  "reword",
  opt.object({
    action: opt.constant("reword"), // discriminator, not a CLI input
    commit: opt.argument(opt.string({ metavar: "COMMIT" })),
  }),
  { brief: opt.message`Reword commit message` },
);

const cli = opt.merge(
  opt.verbose,
  opt.object("Commands", { command: opt.or(rewordCmd, otherCmd) }),
);

// dispatch:
switch (options.command.action) {
  case "reword": ...
}
```

- **Nesting**: a `command` body can itself be `opt.object("Commands", { command: opt.or(...) })` — see `gita rebase reword`. TypeScript narrows the union at each `switch` level.
- **Default command** (run something when no subcommand is given): add a last `opt.or` branch that is a plain `opt.object` with only a discriminator — `opt.object({ action: opt.constant("defaultStatus") })`. It consumes nothing, so it matches when no command token is present, and global options still parse (`proj -y -vv` → default branch). Dispatch it in the same `switch`, usually falling through to the explicit command's case. There is no oclif-style `defaultCommand` option; unlike oclif this also documents itself in the usage line as a bare alternative.
- **Wrapper subcommands** (forward the rest of the command line to another tool): `args: opt.passThrough({ format: "greedy" })` inside the command body, plus `usageLine: [{ type: "ellipsis" }]` in the metadata — this is optique's equivalent of the oclif wrapper's `restArgs()`. Greedy capture takes **all** remaining tokens, including ones that look like the CLI's own options (`proj git log -v` puts `-v` in `args`, not in `verbose`), so global options must be given **before** the subcommand. `passThrough` returns `readonly string[]`, so downstream signatures should accept `readonly string[]` (or spread into a mutable copy).
- **Shared option groups**: define an `opt.object` once and `opt.merge` it into several commands (`buildOptions` in the demo; `specificOrAllInstance` in `vscode-qcfg-cli`).
- **Alternative option sets**: `opt.or` of several small objects each with its own `type: opt.constant(...)` discriminator models "exactly one of these ways to select a target" (`allOption` / `portOption` / `pathOption` in `vscode-qcfg-cli`); include a `constant(undefined)` member to make the whole group optional.
- **Per-subcommand types for handlers**: `opt.InferValue<typeof identifyCommand>` gives the narrowed options type of a single subcommand — use it to type handler method parameters instead of re-deriving from the top-level union.

## Gotchas

Condensed from the official guide's pitfalls chapter; each verified relevant to this monorepo's usage.

- **`or()` requires exactly one branch to match** — it is not "optional alternatives". Wrap with `opt.optional(opt.or(...))` or `opt.withDefault(opt.or(...), fallback)` when "none selected" is valid. Giving two mutually exclusive flags is a _conflict error_, not last-one-wins. A non-consuming `opt.constant(...)` branch acts as a fallback on empty input (the `noInstanceOption` pattern in `vscode-qcfg-cli`) — but only `constant()`-like branches qualify; `argument(...)` does not.
- **`withDefault(multiple(p), fallback)` never takes the fallback** — `multiple()` succeeds with `[]` on no match. Use `{ min: 1 }` on the inner `multiple()`, or post-process with `map`.
- **Parsing order is priority-based, not positional**: commands (15) > options/flags (10) > arguments (5) > constants (0). Declaration order affects only help text; options may appear anywhere on the command line. For genuinely ordered grammars (a positional before a subcommand) use `seq()` (not in the proxy yet).
- **Value-parser surprises**: `integer()` accepts decimal only (no hex/scientific); a _positional_ negative number looks like an option — users need `--` before it; bundled short flags (`-abc`) work only for value-less booleans; `--verbose=true` fails for a value-less option.
- **Combinator arity is capped at 15 arguments** for `or()`/`merge()` type inference — split into nested groups beyond that. `proj` sits exactly at the cap (14 subcommands + a default branch) and infers correctly; adding a 16th branch requires nesting.
- **`opt.run` does not format thrown errors** — unlike the oclif wrapper's `catch`, nothing is verbosity-aware for free. Pass `hideName`/`hideStack`/`showData` to `logger.logError` based on `options.verbose` (see `proj`), otherwise every expected error (missing file, wrong directory) prints a full stack trace.

## Verifying commands

Parse-level mistakes — wrong option wiring, missing discriminators, broken help metadata — surface only at runtime; type-checking and linting do not catch them. After changes, build and run the binary from the package directory:

```sh
# from the package directory, after the `release` (or `build`) task
dist/cmd/<name> --help
dist/cmd/<name> <subcommand> --help
```
