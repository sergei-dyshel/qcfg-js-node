# Writing optique-based CLIs

Knowledge file for the [optique](https://optique.dev/) proxy module in [src/lib/optique.ts](../src/lib/optique.ts). Read this before writing or modifying any CLI that uses optique for command-line parsing.

optique is a combinator-style parser: the CLI is built by composing small parsers and the options type is **inferred** from the composition (`opt.InferValue<typeof cli>`). There are no classes and no decorators — contrast with the [oclif wrapper](oclif.md). For choosing between the two frameworks, see `Choosing a CLI parsing framework` in this package's [AGENTS.md](../AGENTS.md).

**Last resort — official optique guide:** if some knowledge is missing here and cannot be deduced from the repository code, consult [optique-official.md](optique-official.md) (a snapshot of the official optique documentation). Unlike oclif, optique is used almost as-is — the proxy module only re-exports symbols and adds a handful of monorepo-specific helpers — so the official guide applies directly, subject to the monorepo conventions documented in this file (proxy imports, `runProgram`, error handling). The `optique` agent skill ([.agents/skills/optique/SKILL.md](../../../.agents/skills/optique/SKILL.md)) is a link to the copy that the installed `@optique/core` ships, so it describes the installed version. It applies the same way, e.g. use `opt.regExp()` for an option taking a pattern, as it advises.

**Never modify [optique-official.md](optique-official.md)** (unless explicitly asked to) — it is a verbatim snapshot of upstream documentation, not a place for monorepo knowledge. Any optique insight gained during a session (new gotchas, verified behaviors) belongs in **this file** instead — proposed for it, not written into it unasked, like any other instruction file (see the [`update-instructions`](../../../agents/skills/update-instructions/SKILL.md) skill).

Reference CLIs to copy from:

- [src/cmd/agent-hook/main.ts](../src/cmd/agent-hook/main.ts) — canonical flags-only command: no subcommands, just program setup, options and error handling. The only CLI not calling `opt.configureLogging` — it configures file logging itself.
- [src/cmd/gita.ts](../src/cmd/gita.ts) — nested subcommands (`gita rebase reword ...`) with `action: opt.constant(...)` discriminators and a `switch` dispatch.
- [src/cmd/proj.ts](../src/cmd/proj.ts) — many flat subcommands (14) sharing one option group, and a `constant`-only branch acting as default command.
- [src/cmd/vscode-cli.ts](../src/cmd/vscode-cli.ts) — largest optique CLI: reusable option groups shared between subcommands, `opt.or` unions of alternative option sets, per-subcommand `InferValue` types, class-based dispatch.
- [src/cmd/optique-demo.ts](../src/cmd/optique-demo.ts) — showcase of optique parser features, not a real tool. Deliberately exempt from the conventions below — it imports optique directly, spells out the program by hand and must not import anything else from this repository, so every feature it demonstrates stays visible in that one file. Do not "fix" it to use the proxy or `opt.runProgram`.

## The proxy module

Never import `@optique/core/*` or `@optique/run` directly (workspace-wide proxy rule — see root `AGENTS.md`). Import the namespace and alias it `opt`:

```ts
// inside qcfg-js-node:
import { optique as opt } from "../lib/optique-ns";
// from other packages:
import { optique as opt } from "@sergei-dyshel/node";
```

The proxy re-exports only the subset of optique actually used in the monorepo, not the whole API — its `import` + `export` block is the authoritative list. A symbol missing from `opt.` therefore means "not needed so far", not "unsupported". A symbol added to the proxy lands in the bundle of every CLI that imports the proxy, whether or not that CLI uses it: re-exporting `conditional` grew a CLI that never calls it by about 85 KB. Measure the bundle before and after with `stat -c %s dist/cmd/<name>` of a CLI that does not use the symbol, and weigh the growth against what the symbol buys. On top of the re-exports it adds monorepo-specific helpers:

- **`opt.runProgram(parser, metadata, options?)`** — assembles the program and runs it on the process command line with all the shared conventions applied; see `Program boilerplate` below. `options.group` labels the built-in `--help`/`--version` so they join the CLI's own top-level option section, for a CLI that labels its options (see `Named groups`). `options.showDefault` and `options.showChoices` add each option's default and valid values to `--help`, as `[default: "table"]` and `(choices: json, table)`, so a description does not repeat them. Both are off unless given. `showDefault` shows no default for an `opt.withDefault` around an `opt.or`, such as a `--all` flag paired with a repeatable `--status`, or around an `opt.object`, and only the first element of an array default, e.g. `[default: "OPEN"]` for `["OPEN", "PENDING"]`. State such a default in the description instead. `showChoices` lists at most 8 values and ends a longer list with `...`, so the description of an option with more values says where the rest are listed, e.g. a command that prints them.
- **`opt.verbose()`** — standard repeatable `-v`/`--verbose` option group producing `{ verbose: number }` (0 when not given).
- **`opt.timestamp({ metavar? })`**: value parser for a timestamp in the forms `parseTimestamp` of `@sergei-dyshel/node/command-line` accepts (a date, a time or a duration before now), producing a `Date`. A value it rejects fails while parsing, with the usage line.
- **`opt.timestampFormatsHelp()`**: the help on the forms `opt.timestamp` accepts, as a message for a command's `footer` or a description. A newline in it collapses to a space in the rendered help, so put it in a `footer`, where its list stays readable, rather than in an option description.
- **`opt.configureLogging(options, loggingOptions?)`** — wires `options.verbose` into the logging framework; call it immediately after `opt.runProgram(...)`.
- **`opt.handleError(err, options)`** — the terminal error handler: logs the error verbosity-aware and sets `process.exitCode = 1`. Call it from the `catch` in `main()`. Unrelated to the identically named `handleError` in `@sergei-dyshel/vscode/error-handling`, which reports errors to the user from inside an extension.

When a new optique symbol is needed, add it to the proxy's `import` + `export` block in `optique.ts` — do not import it directly in the consumer.

## Program boilerplate

```ts
const cli = opt.merge(
  opt.verbose(),
  opt.object({
    // ...options
  }),
);

type Options = opt.InferValue<typeof cli>;

async function main() {
  const options = opt.runProgram(cli, {
    brief: opt.message`One-line tool description`,
    description: opt.message`Longer text shown under the usage line.`,
  });
  opt.configureLogging(options);

  try {
    // ...actual work
  } catch (err) {
    opt.handleError(err, options);
  }
}

await main();
```

**Never build the program or call `run` by hand** — `opt.runProgram` does both, baking in the conventions shared by every CLI here so that none of them is repeated (or accidentally diverges) at the call site:

- program name from `basename(process.argv[1])` — the binary is bundled, so the name follows how it was invoked
- one version, `"1.0.0"`, for every CLI (none of them is versioned individually), exposed as `--version`
- help only as `--help`, never as a `help` subcommand — a subcommand token would compete with default-command branches and greedy `passThrough` wrappers
- `colors: false` — colored output clashes with user themes
- `aboveError: "usage"` and `errorUsage: "command"`: a parse error is preceded by the usage line of the subcommand it occurred in, rather than by the usage of every subcommand
- `termWidth: "auto"`: option descriptions start after the widest term in the help, so a long term such as `-c, --config-file CONFIG_FILE` stays in line with the rest
- completion only as a **hidden** `--completion` option, which is the form `shcomp` invokes (`<cmd> --completion zsh`); a `completion` subcommand instead of the option makes the CLI ungeneratable by `shcomp`.

Only the metadata differs per CLI — optique's `ProgramMetadata` minus `name`/`version`. Because the run options are fixed, optique's own `run` and the symbols for building a program by hand are intentionally **not** re-exported by the proxy; a CLI that genuinely needs raw run options (async parser, source contexts, custom exit code) has to re-add them deliberately. `runProgram` handles sync parsers only, which is all of them today.

What stays per-CLI boilerplate:

- **Logging**: call `opt.configureLogging(options)` right after `runProgram`.
- **Errors**: wrap the body of `main()` in a `try` and hand anything that escapes to `opt.handleError(err, options)` — never `process.exit()` (see root `AGENTS.md`), and never format the error yourself, so every CLI reports failures identically.
- Call `initCliConfig()` (or `initCliConfigAmzn()`) inside the `try` before using config-backed lib modules.

## Declaring options

- Every user-visible description is an `opt.message` template literal: ``description: opt.message`Port number` ``. Interpolate a literal the user types (a flag, a value, a command name) as `${"--force"}` rather than writing it into the text: optique renders an interpolated value in colour on a terminal and quoted (`"--force"`) otherwise, so typing the quotes yourself prints them twice-styled and never highlights the value. An interpolated value is rendered as a JSON string, so a backslash in it prints doubled: `${"\\.java$"}` shows as `"\\.java$"`, which is wrong to copy into a shell. Pick an example without a backslash, or write such a value into the text, where it prints as written. A command line or a fragment of code that the user would type as a whole, such as a query or an example command, is interpolated with `opt.commandLine("…")`, which renders in backticks (`` `foo AND bar` ``) where `${"…"}` renders a quoted string (`"foo AND bar"`). A value interpolated only to avoid repeating a constant, such as a default that a description states, renders quoted too: `${String(DEFAULT_MAX_RESULTS)}` shows as `"1000"`. Interpolate it as `${opt.text(String(DEFAULT_MAX_RESULTS))}`, which renders as plain text.
- **Long descriptions use `opt.dedentMessage`**, which dedents the template before building the message. Prettier can not break template literals, so a multi-sentence `opt.message` leaves a line far over the 100-column limit (one `jsonc` description reached 259). `dedentMessage` lets the text be written as an indented block with one sentence per line (break at a clause when a single sentence still does not fit), keeping the source within the limit. Substituted terms (`optionName(...)`, nested messages) survive, escapes are processed exactly as by `message`, and optique renders a single newline as a space, so the help reads as the one-line form would. A blank line starts a new paragraph instead. Neither `format-check` nor `lint` reports a template literal that is longer than the print width, so an `opt.message` that grew past 100 columns passes `release`. After adding or editing descriptions, list the over-width lines (`awk 'length > 100' src/cmd/<name>/*.ts`) and convert each to `opt.dedentMessage`.
- **Boolean option (most common)**: plain `opt.option("--remote", {...})` _without_ a value parser — `false` when absent, never fails; no `optional()` wrapper needed. Use `opt.flag` only when the flag is _required_ (parsing fails when absent) — most importantly as a member of an `opt.or` union of alternative option sets, where a never-failing plain `option()` would make its branch always match and shadow the rest; `opt.optional(opt.flag(...))` yields `true | undefined` when "not given" must be distinguishable from `false`.
- **Negatable boolean pair** (`--log` / `--no-log`): `opt.negatableFlag({ positive: ["-l", "--log"], negative: "--no-log" }, {...})` — renders as one help entry, errors on `--log --no-log` conflict. Wrap in `optional()` or `withDefault(..., () => lazyDefault())` since it is required by itself. Note: `withDefault(option("--watch"), true)` can never be turned off — this is exactly the case for `negatableFlag`.
- **Three-way boolean** (`true` / `false` / "user didn't say"): `opt.optional(opt.negatableFlag({ positive: ["-y", "--yes"], negative: ["-n", "--no"] }, {...}))` — infers `boolean | undefined`, so the two explicit answers stay distinguishable from the absent flag. This is the shape to use when the unset case has its own behavior rather than being a synonym for `false` (e.g. `proj`'s `--yes`/`--no`: confirm, refuse, or prompt). Both spellings may be short options, and giving both still errors as a conflict.
- **Optional option**: `opt.optional(opt.option("--message", opt.string(), {...}))` — type is `string | undefined`.
- **Option with default**: `opt.withDefault(opt.option("--port", opt.port()), 3000)`.
- **Default without a value to print** (e.g. an end time that defaults to now): give `opt.withDefault` a `message`, which `showDefault` prints in place of the value: ``opt.withDefault(opt.option("--end", opt.string()), undefined, { message: opt.message`now` })`` shows `[default: now]`.
- **Value parsers**: `opt.string({ metavar: "COMMIT" })`, `opt.integer({ min: 1 })`, `opt.choice(["a", "b"])` (infers the literal union automatically — no `as const` needed), `opt.path({ mustExist: true })`. `metavar` sets the placeholder in help.
- **Positional argument**: `opt.argument(opt.string({ metavar: "FILE" }), {...})`; repeatable via `opt.multiple(..., { min: 1 })`.
- **Named groups**: `opt.object("Build Options", {...})` or `opt.group("Build Options", parser)` — the string becomes a section header in help output. **Do not wrap options in `opt.group("Options", ...)` just to give them a header** — with the command list labeled by `opt.group("Commands", ...)` (see `Subcommands` below), ungrouped options are listed without one, and that is accepted. A CLI that does group every subcommand's options under `Options` passes the same label as `opt.runProgram(..., { group })` so `--help`/`--version` join them.
- **Help too long for a description goes in the command's `footer`**, an option of `opt.command` beside `brief` and `description`, which renders after the options: the syntax of a query argument, or examples. Write it with `opt.dedentMessage`. A source newline renders as a space, so end each line of a list with `${opt.lineBreak()}`, which renders a line break and absorbs the newline after it, and leave a blank line between paragraphs.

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

const cli = opt.merge(opt.verbose(), opt.or(rewordCmd, otherCmd));

// dispatch:
switch (options.action) {
  case "reword": ...
}
```

- **Leave a list of commands unlabeled, or label it with `opt.group("Commands", opt.or(...))`, never with `opt.object("Commands", { command: opt.or(...) })`.** `opt.runProgram` titles every untitled list of commands `Commands` through optique's `helpSections` run setting, and keeps a titled group as it is. The labeled `object` carries its label into every subcommand's `--help`: the subcommand's ungrouped options are listed under `Commands:`. `group` labels only the command list. `group` adds no key, so the subcommand's fields merge into the top-level options and dispatch reads `options.action` rather than `options.command.action`. An unlabeled `opt.object({ command: opt.or(...) })` keeps the key, for a CLI whose dispatch must get the command's options without the top-level ones. The `object` form is harmless only in a CLI that groups all of its options.
- **Nesting**: a `command` body can itself be an `opt.or(...)` of commands, which `opt.runProgram` titles `Commands` on the parent command's `--help`, as it does with the top-level list. Nested fields merge flat too, so the `action` of every leaf command lands in one union dispatched by a single `switch` — keep discriminators unique across levels. See `gita rebase reword`.
- **Default command** (run something when no subcommand is given): add a last `opt.or` branch that is a plain `opt.object` with only a discriminator — `opt.object({ action: opt.constant("defaultStatus") })`. It consumes nothing, so it matches when no command token is present, and global options still parse (`proj -y -vv` → default branch). Dispatch it in the same `switch`, usually falling through to the explicit command's case. There is no oclif-style `defaultCommand` option; unlike oclif this also documents itself in the usage line as a bare alternative. Wrap the default branch in `opt.merge(body, { hidden: "doc" })` so the top-level `--help` lists only the commands and leaves the body's options to `<command> --help`; `hidden` on `merge`/`group` propagates to every term inside, and `"doc"` keeps the options in completion, which `hidden: true` would drop. Give it `hidden: "help"` instead when its line in the usage synopsis should go too: the top-level `--help` then leaves the branch out of both, and completion still offers its options. `opt.runProgram(…, { showUsage: false })` would drop the synopsis of every help page, the subcommands' pages included, unless a command sets its own `showUsage`. The fallback only fires when this branch is a **direct** member of the top-level `opt.or` — nesting it inside an inner `opt.or(...)` (e.g. grouped with a real command to stay under the 15-argument cap) breaks it: the inner `or` accepts tokens, so the outer `or` no longer sees a zero-consumed constant branch and fails with "No matching command or argument found" on empty input. When you must nest to fit the cap, group two real (token-consuming) commands and keep the default branch at the top level. A default branch may also carry a full option set and a positional, so that `tool [opts] [ARG]` behaves like `tool run [opts] [ARG]`: build the command's body as a standalone parser, pass it to `opt.command("run", body, …)` **and** add the same `body` as the **last** `opt.or` branch. `or` commits to the first branch that succeeds, so the command branches must precede it — with the bare body first, `run X` fails with `Unexpected option or subcommand: X` and `ps` parses as the positional. Such a branch is not a zero-consumed fallback (it has an argument), so empty input still fails with `No matching command found`; add a separate pure-`constant` branch alongside it when a bare `tool` must work too — the two coexist. An option the body shares with a command parses as the default branch when given before the command name (e.g. `tool -I ps` runs the default with `ps` as its positional). **A command whose options do not parse can also end up in the default branch.** `or` keeps parsing with the branch that took the previous token. When that branch rejects a token another branch accepts, `or` re-parses the rejecting branch's last parse step (e.g. its name, or its last option with that option's value) in the accepting branch, and switches to it if the step parses there too. Only that step carries over, and the tokens before it are dropped. So when only the default accepts `--force`, `tool ps --force` runs the default with `ps` as its positional, and `tool ps -a --force` runs it without `ps` when the default accepts `-a` too. When the default rejects the carried step instead, the parse fails with `"<step>" and "<token>" cannot be used together.`, which reads as a conflict between two options of one command. Prefer requiring the command name over a default branch that carries a command's options: optique's `OrOptions` holds only `errors`, so the replay cannot be switched off, and every command whose options overlap the default's is exposed to it.
- **Wrapper subcommands** (forward the rest of the command line to another tool): use `args: opt.passThrough({ format: "greedy" })` inside the command body. This is optique's equivalent of the oclif wrapper's `restArgs()`. Greedy capture takes **all** remaining tokens, including ones that look like the CLI's own options (`proj git log -v` puts `-v` in `args`, not in `verbose`), so global options must be given **before** the subcommand. `passThrough` returns `readonly string[]`, so downstream signatures should accept `readonly string[]` (or spread into a mutable copy).

  **Merge wrapper-local option groups separately from the object containing its positionals and greedy capture.** Keeping options beside greedy capture can turn a consuming option error into forwarded arguments. Keep all positionals together. Wrappers without local options do not need this separation.

  **Preserve required operands and wrapper options in the command-help synopsis.** Omit `usageLine` or derive it from the default tail unless abbreviating the whole tail is intentional. An ellipsis-only override replaces the entire tail. Check command help separately from error usage, which ignores this override.

  **Name the first forwarded token as a positional and put it in `opt.seq` with the capture, or `<wrapper> --help` never shows help.** Inside an `opt.object`, a bare greedy `passThrough` beside the wrapper's positionals takes `--help` before those positionals have their tokens: `argument()` rejects an option-like token, the pass-through accepts anything, and the parse then fails at completion for the missing positional (`Expected a REGION, but too few arguments`). optique recognizes a help request only in a failure's _unconsumed_ arguments, and the capture left none, so the user gets that error instead of the help page. The `nextToken` format behaves the same; only `equalsOnly` lets `--help` through. The fix is `opt.seq(opt.argument(opt.string({ metavar: "TOOL" })), opt.passThrough({ format: "greedy" }))`, mapped to one flat array (`([first, rest]) => [first, ...rest]`): `seq` consults the pass-through only after the positional has taken a token, so a leading `--help` fails on the positional with the token unconsumed and the built-in help sees it, while `--help` after the first forwarded token is still forwarded, as a wrapper should. Give the capture `hidden: "doc"`, as in `opt.passThrough({ format: "greedy", hidden: "doc" })`: without it, the command's `--help` lists an empty `[...]` row among its options, while the usage line shows `[...]` either way. Two caveats:
  - When the whole tail may be absent, wrap the sequence in `opt.multiple(..., { max: 1 })` and flatten, not in `opt.optional`/`opt.withDefault`: those fail at completion on an empty tail with `Expected a TOOL, but too few arguments`, because the sequence succeeds without consuming anything and is thereby counted as present.
  - The synopsis sorter treats only `argument` terms (and `optional`/`multiple` around one) as positionals, so the `sequence` term sorts among the options and lands before the command's other positionals (`[-n] TOOL [...] [-v] REGION HOST`). A command `usageLine` built from the parsers' own `.usage` terms plus hand-written `TOOL [ARG...]` terms fixes the command page (optique sorts it too: a term whose last element is an argument goes after the others, so a placeholder that must come first, such as `[OPTIONS...]`, is a `literal` term rather than an `argument` one); the top-level synopsis and the usage printed with a parse error ignore `usageLine`.

- **Shared option groups**: define an `opt.object` once and `opt.merge` it into several commands (see for example `specificOrAllInstance` in `vscode-cli`).
- **Alternative option sets**: `opt.or` of several small objects each with its own `type: opt.constant(...)` discriminator models "exactly one of these ways to select a target" (`allOption` / `portOption` / `pathOption` in `vscode-cli`); include a `constant(undefined)` member to make the whole group optional.
- **Options valid only for one value of another option** (`--all` only with `--format json`): `opt.conditional(discriminator, branches, defaultBranch)`, e.g. `opt.conditional(opt.option("-f", "--format", opt.choice(["json", "text"])), { json: jsonOptions, text: opt.object({}) }, opt.merge(jsonOptions, { hidden: "doc" }))`. It parses to a tuple `[value, branchOptions]`, with `undefined` as the value when the default branch applies, so dispatch with a `switch` on the first element. `-f text --all` then fails at parse time with `Unexpected option or argument: "--all".`, before the command runs. The help lists the branch options under `Options when json:`; hiding the default branch with `hidden: "doc"` keeps it from listing them a second time under `Default options:`. Prefer it to an `opt.or` of one object per value of the option: each branch then declares its own `--format` option, which the help lists once per branch with only that branch's choice, e.g. `(choices: text)`. `@optique/core` does not export the state type of `conditional`, so an exported command built on it fails `compile` with `TS4023 … has or is using name 'ConditionalState' … but cannot be named`. Keep the `conditional` in its own constant and give the parser you use a declared type that leaves the state out: `const output: opt.Parser<"sync", opt.InferValue<typeof conditionalOutput>> = conditionalOutput;`.
- **Mutually exclusive option sets read as plain fields** (no discriminator, each option in one set): give each `opt.or` branch only its own options and default the fields of the other branches once, in an `opt.map` over the optional `or`, e.g. `opt.map(opt.optional(opt.or(quietOption, limitOption)), (options) => ({ quiet: false, limit: undefined, ...options }))`. `opt.optional` covers the empty command line, which no branch of options matches, and options from two branches still fail as a conflict (`… cannot be used together`). Padding each branch with `opt.constant(...)` fields for the other branches' options under an `opt.withDefault` parses the same, but repeats every field in each branch and again in the default.
- **Per-subcommand types for handlers**: `opt.InferValue<typeof identifyCommand>` gives the narrowed options type of a single subcommand — use it to type handler method parameters instead of re-deriving from the top-level union. The same goes for one branch of an `or` inside a command: hoist the branch into a named constant (as `vscode-cli` does with `pathOption`) and type its handler with `opt.InferValue` of that constant, not with an `Extract<…>` of the whole command's options.
- **One option required only when another is given** (`jsonc --inplace` requires `--input`, while `--input` alone is optional): `opt.or` of two branches, **permissive first**, with the whole `or` wrapped in `opt.withDefault` — the permissive branch keeps the option `opt.optional(...)` and pins the gating flag with `opt.constant(false)`, the strict branch declares both as required (`opt.flag` + the bare option), and the `withDefault` value is the all-absent case. See `rewriteOptions` in [src/cmd/jsonc.ts](../src/cmd/jsonc.ts). Both parts are load-bearing:
  - _Branch order_: `or` commits to the first branch that matches, so a strict-first ordering makes `-i FILE` alone select the in-place branch and then report the gating flag as missing. `opt.longestMatch` does **not** rescue a strict-first ordering — it also picks by tokens consumed before checking completeness.
  - _The `withDefault` wrapper_: without it, giving **none** of the options fails with `No matching option found`, because a branch of only `optional()` options never matches an empty command line even though every field has a fallback (`constant()` members do not save it). This is easy to miss — every option of the group is optional, so nothing in the types or the help output hints that the empty case is unparseable.

  Sharing option names across branches is fine, and mutual exclusion of the two destinations comes free as a conflict error.

- **One option allowed only together with another, both in one field**: `opt.withDefault(opt.object({ limit: opt.option("--limit", …), burst: opt.withDefault(opt.option("--burst", …), …) }), undefined)`. The field is `undefined` when neither option is given, `--burst` alone fails with ``Missing option `--limit`.`` after the usage line, and the usage line shows `[--limit N [--burst N]]`. Prefer it to the `opt.or` recipe above when the two values can travel in one object. When the member that the other option needs is an `opt.or`, such as a choice between two flags, the other option alone fails with `No matching option found.` instead. Give that `or` the message through its `errors.noMatch` option, e.g. ``{ errors: { noMatch: opt.message`Missing option ${"--recursive"} or ${"--all"}.` } }``.

- **At least one of two option groups, both allowed together**: `opt.or(opt.object({ first: opt.constant(undefined), second: secondGroup }), opt.object({ first: firstGroup, second: opt.optional(secondGroup) }))`, **the branch without the first group first**. With this order, giving neither group fails with `No matching option found`. With the other order, the second group given alone fails the same way, because `or` commits to the first branch that takes a token.

## Gotchas

Condensed from the official guide's pitfalls chapter; each verified relevant to this monorepo's usage.

- **`or()` requires exactly one branch to match** — it is not "optional alternatives". Wrap with `opt.optional(opt.or(...))` or `opt.withDefault(opt.or(...), fallback)` when "none selected" is valid. Giving two mutually exclusive flags is a _conflict error_, not last-one-wins. A non-consuming `opt.constant(...)` branch acts as a fallback on empty input (the `noInstanceOption` pattern in `vscode-cli`) — and so does a `withDefault(argument(...))` branch, in either position. No other branch does: one holding an option wrapped in `optional()` or `withDefault()`, or a bare `argument(...)`, fails an empty command line with `No matching option found.`, and so does a constant branch with a single `optional(option(...))` added. To default an option that forms a branch of its own, put the default on the whole `or`, `opt.withDefault(opt.or(...), fallback)`, never on the option inside it.
- **`withDefault(multiple(p), fallback)` never takes the fallback** — `multiple()` succeeds with `[]` on no match. Use `{ min: 1 }` on the inner `multiple()`, or post-process with `map`.
- **Parsing order is priority-based, not positional**: commands (15) > options/flags (10) > arguments (5) > constants (0). For _options_ declaration order affects only help text, and they may appear anywhere on the command line. For genuinely ordered grammars (a positional before a subcommand, or before a greedy pass-through, see `Wrapper subcommands` above) use `opt.seq()`.
- **Declare all positional arguments of a command in a single `opt.object`.** Across merged objects, arguments bind in merge order, so merging a shared `pathOptions` group _after_ the group declaring `VALUE` makes `set` take `VALUE PATH`. The types do not show the order: both are `opt.string`, so the tool silently writes the path as a value. The usage line does not always show it either: an object holding only `VALUE`, merged before one holding `PATH` and `--force`, binds `VALUE PATH`, while the usage line shows `[--force] PATH VALUE`.

  **An optional positional before a required one (`cmd [NAME] VALUE`) takes an `opt.or` of two objects.** In a single `opt.object`, a lone argument binds to `NAME` and the parse fails with ``Expected a `VALUE`, but too few arguments.``, and `opt.seq` fails the same way. Put an object holding `VALUE` alone, with `name: opt.constant(undefined)`, first, and an object holding both positionals second, and merge the command's options beside the `or`. In the other order, a lone argument fails the same way. `or` keeps the first object while it accepts the tokens, and a second argument moves the parse to the second object by the replay that `Subcommands: discriminated unions` describes. Give `VALUE` `hidden: "doc"` in the first object, so that the help lists it once. The usage line shows `(VALUE | NAME VALUE)`. A third argument fails with `"X" "Y" and "Z" cannot be used together.`, which reads as a conflict rather than as an extra argument.

  **A positional and an option that exclude each other take an `opt.or` of two objects, the first holding the option and the second the positional, each with the command's other positionals.** An `opt.or` of the positional and the option alone, merged beside the other positionals, takes the first argument for its positional wherever it sits in the merge.

- **Value-parser surprises**: `integer()` accepts decimal only (no hex/scientific); a _positional_ negative number looks like an option — users need `--` before it; a value-taking short option takes its value glued (`-n5`) or as the next token, also at the end of a bundle (`-xn5`, `-xn 5`), and placed before other flags it takes the rest of the bundle as its value: `-nx` gives `-n` the value `x` and leaves `-x` off, which a `string()` option accepts without an error, while `-nx 5` fails with `Unexpected option or argument: "5".`; `--verbose=true` fails for a value-less option.
- **Value-parser validation cannot depend on a flag without a value**: `opt.path({ mustExist: true })` rejects a missing file before any of your code runs, which makes a `--create`-style flag that tolerates a missing file impossible to honor. Options that another flag may relax must be validated when used — drop `mustExist` and `check()` existence at the point of reading (see `readInput` in [src/cmd/jsonc.ts](../src/cmd/jsonc.ts)). The trade-off is losing the usage line that accompanies parse errors, for every command sharing the option. An option whose valid values depend on another option's value can derive its value parser from that option with `dependency()` of `@optique/core/dependency` (see `Inter-option dependencies` in [optique-official.md](optique-official.md)), which the proxy module does not re-export yet.
- **Combinator arity is capped at 15 arguments** for `or()`/`merge()` type inference — split into nested groups beyond that. `proj` sits exactly at the cap (14 subcommands + a default branch) and infers correctly; adding a 16th branch requires nesting.
- **`opt.runProgram` does not format thrown errors** — it only parses the command line, so unlike the oclif wrapper there is no base-class `catch` doing it for you. Without an explicit `try`/`catch` calling `opt.handleError`, every expected error (missing file, wrong directory) surfaces as an unhandled rejection with a full stack trace.
- **A type error inside `run()`'s options surfaces as a wrong overload, not as the mismatch.** The sync-returning overload is guarded on the options literal type-checking exactly; a single bad field (e.g. `version: { value: x }` where `x` is `string | undefined`) makes it fall through to the `Parser`-taking overload, and the reported error is about `Promise<unknown>` and missing `$valueType`. When you see that, look for a mistyped field in the options object rather than at the parser.
- **Word wrapping may break a line between a term and the punctuation glued to it.** The boundary after an interpolated value or `opt.commandLine` is a break opportunity even without a space, so ``e.g. `filepath:.rb,.erb`, and`` can print the comma at the start of the next line, while a plain word keeps its comma. When a wrapped footer shows a line starting with punctuation, reword the sentence so a word follows the term.

## Verifying commands

**Verify greedy wrappers with a parser-only probe before treating `<tool> <wrapper> --help` as a help-only smoke test.** Greedy capture can consume `--help` and reach normal dispatch. Missing required operands can instead produce a parse error. Preserve intentional forwarding of help to the wrapped tool.

Parse-level mistakes — wrong option wiring, missing discriminators, broken help metadata — surface only at runtime; type-checking and linting do not catch them. After changes, build and run the binary from the package directory:

```sh
# from the package directory, after the `release` (or `build`) task
dist/cmd/<name> --help
dist/cmd/<name> <subcommand> --help
```

**Pipe the help to read each description on one line, and leave `COLUMNS` unset.** optique wraps the help to the width of a terminal, and to `COLUMNS` only when stdout is not a terminal. So a narrow terminal re-wraps the descriptions whatever `COLUMNS` says, while piped output is not wrapped at all without it.

```sh
dist/cmd/<name> --help | cat
```
