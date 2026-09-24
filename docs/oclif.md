# Writing oclif commands

Knowledge file for the oclif wrapper in [src/lib/oclif.ts](../src/lib/oclif.ts). Read this before adding or restructuring any oclif command class, in this package or in any package that builds CLIs on top of `@sergei-dyshel/node/oclif` (e.g. `SergeiJsTools`).

This file documents conventions and non-obvious mechanics only — it is not a substitute for the JSDoc in `oclif.ts` or the upstream [oclif docs](https://oclif.io/docs/introduction).

**Last resort — official oclif guide:** if some knowledge is missing here and cannot be deduced from the repository code, consult [oclif-official.md](oclif-official.md) (a snapshot of the official oclif guide). Caveat: this monorepo wraps oclif with its own helpers in [src/lib/oclif.ts](../src/lib/oclif.ts), so the official guide is **not directly applicable** — before following its advice, check the [Known differences from official usage guide](#known-differences-from-official-usage-guide) section below.

**Never modify [oclif-official.md](oclif-official.md)** (unless explicitly asked to) — it is a verbatim snapshot of upstream documentation, not a place for monorepo knowledge. Any oclif insight gained during a session (new gotchas, verified behaviors, divergences from the official guide) belongs in **this file** instead — proposed for it, not written into it unasked, like any other instruction file (see the [`update-instructions`](../../../agents/skills/update-instructions/SKILL.md) skill).

Reference CLIs to copy from: [src/cmd/syg.ts](../src/cmd/syg.ts) (largest single-file CLI: topics, aliases, `restArgs`, default command), [src/tools/qcfg-build.ts](../src/tools/qcfg-build.ts) (root `baseFlags`, `strict = false`), `SergeiJsTools/src/cmd/` (for example `rio` — folder-based CLI with commands split across files; `critic` — intermediate abstract class sharing flags and `run()`).

## Entry-point boilerplate

Every CLI entry point (single file `src/cmd/<name>.ts` or folder `src/cmd/<name>/main.ts`) must contain:

```ts
import { allOclifCommands, OclifHelp, runCli } from "@sergei-dyshel/node/oclif";
export { allOclifCommands, OclifHelp }; // MANDATORY — oclif resolves commands/help through these exports

void runCli(import.meta.filename, import.meta.dirname, {
  description: "mycli - what it does",
  topics: {}, // required key even when empty; add entries when using multi-component command names
});
```

- **The `export { allOclifCommands, OclifHelp };` re-export is mandatory.** `runCli` points oclif's command-discovery and help-class config at these identifiers _in the entry file_; without the re-export the CLI fails at runtime (not compile time) to find its commands.
- **Folder-based CLIs register commands via side-effect imports**: `main.ts` does `import "./review"; import "./workspace";` — each such file defines `@command()` classes whose decorators register into `allOclifCommands` at import time. Forgetting the import silently omits those subcommands.
- `runCli` options: `defaultCommand` (string name or command class) runs when no argv is given and is advertised in help; `development: true` enables stack traces for parse errors.
- In `SergeiJsTools`, entry points must also apply the `restoreAmznConsole()` pattern — see that package's `AGENTS.md`.

## Declaring commands: `@command` decorator

Commands are declared with the `@command()` class decorator (not oclif's file-based discovery):

- `@command("name")` — plain subcommand.
- `@command(["remote", "add"])` — multi-component name; renders as `mycli remote add` (topic separator is a space). Add the topic (`remote`) to `runCli`'s `topics` with a description. **Known bug (see decorator JSDoc): multi-component names don't work with `aliases`.**
- `@command("oclif", { parent: GenCommand })` — nests under another command class as parent.
- `static override aliases = ["remote:remove"]` — alias components separated by `:`. Aliases are hidden from root help.
- Exporting the decorated class is **not** required — registration happens via the decorator when the module is evaluated (e.g. `GenCommand` in `shcomp.ts` is module-private). Export a command class only when something else imports it (as a `parent`, `defaultCommand`, or for `alt`-style references).

## Flags and args essentials

- **Use `flagsInput({...})` / `argsInput({...})` wrappers** for every `static flags` / `static args` / `static baseFlags` definition — they pin the correct input type so `CommandFlags`/`CommandArgs` inference works.
- **Use the local `Flags` namespace, not raw oclif flags.** It re-exports oclif's flags plus fixes and helpers: `Flags.boolean` (correctly infers `boolean` vs `boolean | undefined`, auto-`allowNo` for default-true flags), `Flags.count` (repeatable `-vvv`; **`undefined` when not given at all**, not 0), and prepackaged common flags, spread into flag definitions (e.g. `...Flags.yes()`).
- **camelCase in code, kebab-case on the CLI — automatic.** Declare `dryRun` in `flags`; the parser exposes `--dry-run` to users and `this.flags.dryRun` in code. Never write kebab-case keys in flag/arg definitions.
- **Variadic positional input has two mechanisms:**
  - `static override strict = false` — everything lands in `this.argv` (typical for "list of names" commands). The declared args still document usage/help; iterate `this.argv` in `run()`.
  - `...restArgs({ name: "CMD", required: true })` — for "wrapper" commands (e.g. `qcfg-build run`) where parsing must stop at the first unknown token or `--` and pass the remainder through verbatim in `this.argv`. Must be last in `args`; incompatible with `strict = false`.
- `enableJsonFlag` and oclif hooks (`addHook`) exist but are currently unused in the monorepo — prefer an explicit `json: Flags.boolean(...)` flag (see `critic.ts`) over `enableJsonFlag`.

## Sharing flags across subcommands

Put shared flags in an **abstract intermediate class**'s `static baseFlags`, not in `static flags`.

`CommandFlags<typeof X>` is derived from `X["baseFlags"] & X["flags"]`, so flags declared in `baseFlags` are inherited by subclasses **and** leave `static flags` free for each subclass's own flags. Declaring shared flags in `static flags` instead forces every subclass that wants its own flags to re-spread the parent's, which is easy to get wrong and silently drops flags when forgotten.

```ts
/** Base class for subcommands listing multiple reviews with common filtering and output flags. */
abstract class ListReviewsCommand extends RootCommand {
  static override baseFlags = flagsInput({
    ...RootCommand.baseFlags, // never omit — drops inherited flags like --verbose
    days: Flags.integer({ char: "d", default: 30, summary: "..." }),
    json: Flags.boolean({ summary: "..." }),
  });

  declare protected flags: CommandFlags<typeof ListReviewsCommand>;

  /** Implemented by each subcommand. */
  protected abstract fetchReviews(): Promise<Review[] | undefined>;

  override async run() {
    const reviews = await this.fetchReviews();
    // ...shared output handling
  }
}

@command("get-by-reviewer")
export class GetByReviewerCommand extends ListReviewsCommand {
  declare protected flags: CommandFlags<typeof GetByReviewerCommand>;
  static override flags = flagsInput({
    team: Flags.boolean({ char: "t", summary: "..." }),
  });

  protected override fetchReviews() {
    /* uses both this.flags.days and this.flags.team */
  }
}
```

Rules:

- **Always spread the parent's `baseFlags`** (`...RootCommand.baseFlags`) when overriding — otherwise inherited flags such as `--verbose` disappear from parsing and from `--help`.
- **Check `baseFlags` up the whole class chain before assigning a `char`.** oclif does not detect a short flag defined both in an inherited `baseFlags` and a subclass's `flags` — the inherited one wins silently, so the new flag can not be reached by its short form and the argument is fed to the wrong option. Grep for `char: "x"` across the CLI's files before picking one; when every letter is taken, leave the flag long-only.
- **Re-declare `flags` at every level** that adds flags: `declare protected flags: CommandFlags<typeof ThisClass>`. Without it the property keeps the parent's narrower type and the new flags are not visible to the type checker.
- Prefer putting the shared `run()` in the base class and exposing an **abstract method** for the per-subcommand part (fetching, computing), so output formatting and flag interpretation live in exactly one place.
- Derive flag-dependent values in the base class too (e.g. a `protected get active() { return !this.flags.all; }`) rather than repeating the inversion at each call site.

## Structuring a CLI with several subcommands

A typical multi-subcommand CLI has two or three class layers:

1. **`RootCommand`** (abstract, extends `BaseCommandWithVerbosity`) — per-invocation setup shared by _every_ subcommand: creating service clients in `init()`, calling `initCliConfig*()`, installing terminate handlers. Also the place for globally applicable flags (e.g. `Flags.chdir()`).
2. **Optional intermediate abstract class(es)** — shared flags plus shared `run()` for a _family_ of subcommands (see above).
3. **Concrete `@command("...")` classes** — one per subcommand.

Note that `init()` overrides must call `await super.init()` first; that is what performs flag/arg parsing, so `this.flags` and `this.args` are unusable before it.

## Naming

The CLI-facing subcommand name comes solely from the `@command("...")` decorator argument — class names are invisible to users. Keep the class name aligned with the subcommand name anyway (`get-by-author` → `GetByAuthorCommand`) so the source stays greppable from `--help` output.

For help text, `static override summary` is the short one-liner (shown in command lists) and `static override description` is the longer text; setting only `description` is fine for simple commands.

## Validating flag combinations

For constraints oclif can express declaratively, prefer the helpers in `oclif.ts` over hand-rolled checks: `mutuallyExclusive()`, `exactlyOne()`, and the per-flag `exclusive` / `dependsOn` options. Use `helpGroup()` to group related flags into their own `--help` section.

For constraints oclif cannot express — e.g. "this positional argument becomes mandatory when `--team` is given" — validate in code with `check()` from `@sergei-dyshel/typescript/error`. It throws `NonCriticalError`, which surfaces as a short one-line message instead of a stack trace. Do **not** use `assert()` for user input; that is for programming invariants.

## Exiting early

To end a command with a given status from inside `run()` or `init()`, call `this.exit(N)` — never `process.exit()` (see the root `AGENTS.md`). It **throws** an `ExitError` (message `EEXIT: N`, status in `err.oclif.exit` — not `err.exitCode`), which is delivered to the command's `catch` like any other error; `BaseCommandWithVerbosity.catch` turns it into `process.exitCode` without logging it.

A `catch` override must therefore pass `ExitError` through to `super.catch` untouched. Logging it, or re-exiting with a computed code, turns an intentional exit into a failure — and the type checker can not tell: a wrapper `catch` that read `err.exitCode` (always `undefined` on an `ExitError`) and fell back to `1` made `syg sync --silent` print `EEXIT: 0` and exit with status 1, while `release` stayed green.

## Verifying commands

Type-checking and linting do **not** catch several classes of oclif mistakes: flags dropped by a forgotten `baseFlags` spread, wrong generated command names, or missing `init()` setup that only fails at runtime. After changing command structure, build and actually run the binary:

```sh
# from the package directory, after the `release` (or `build`) task
dist/cmd/<name> --help
dist/cmd/<name> <subcommand> --help
dist/cmd/<name> <subcommand> <typical args>
```

Check that every expected subcommand is listed at the top level, that inherited _and_ own flags appear in each subcommand's help, and that at least one real invocation produces output. See also the `qcfg-build` usage notes in [AGENTS.md](../AGENTS.md) for where build output lands.

## Known differences from official usage guide

Where [oclif-official.md](oclif-official.md) and monorepo practice disagree, monorepo practice wins. Concrete divergences, with direction:

- **Bundling.** The official guide states bundling is unsupported and a CLI cannot be shipped as a single file. This monorepo does exactly that: `qcfg-build` bundles every CLI into a single executable with esbuild, and `runCli` exists specifically to make that work (it feeds oclif a mocked `package.json`). Ignore all official advice premised on an unbundled `bin/run.js` + `package.json` layout (bin scripts, `oclif generate`/`oclif init` scaffolding, `oclif.manifest.json`).
- **Command discovery and topics.** Official default is the `pattern` strategy — commands found by file globs, topics implied by subdirectories under `src/commands/`. Here `runCli` configures the `explicit` strategy wired through the `@command` decorator and `allOclifCommands`; the directory layout has no effect on command naming, and topics are declared in `runCli`'s `topics` option.
- **stdin default is flipped.** Officially, positional args can be piped via stdin by default and `ignoreStdin: true` opts out. The wrapper sets `ignoreStdin` to `true` by default — stdin piping is **off** unless an arg explicitly sets `ignoreStdin: false`.
- **Flag key casing.** The official guide has no case conversion — a flag is exposed exactly as its key is spelled. The wrapper converts camelCase keys to kebab-case CLI flags automatically (see [Flags and args essentials](#flags-and-args-essentials)); official examples with kebab-case keys must not be copied verbatim.
- **JSON output and logging.** Official recommendation is `enableJsonFlag` plus `this.log()` (auto-suppressed under `--json`). Monorepo convention is an explicit `json: Flags.boolean(...)` flag plus `console.log`; `enableJsonFlag` is unused.
- **Error handling.** Official guide centers on `this.error()` and custom `catch`/`bin/run.js` handlers. Here `BaseCommandWithVerbosity.catch` already formats errors (verbosity-aware), and user-input validation goes through `check()` — see [Validating flag combinations](#validating-flag-combinations).
- **Base-class typing.** The official custom-base-class recipe uses a generic class (`BaseCommand<T extends typeof Command>`) with flags assigned in `init()`. The monorepo pattern is non-generic `declare protected flags: CommandFlags<typeof ThisClass>` at each level (see [Sharing flags across subcommands](#sharing-flags-across-subcommands)); do not mix the two styles.
- **Variadic args.** The official guide's primary mechanism is `multiple: true` on an arg. Unused in this monorepo — use `strict = false` or `restArgs()` instead (see [Flags and args essentials](#flags-and-args-essentials)).
- **Command-level `Constraints` API** (`Constraints.flags(...).are.mutuallyExclusive()`): documented officially but unused here; the wrapper's `mutuallyExclusive()` / `exactlyOne()` helpers cover the same ground.

Still applicable from the official guide: the flag-level `exclusive` / `dependsOn` / `exactlyOne` properties, the 10-second post-`run` timeout (un-awaited promises in `run()` get killed), `this.config` properties, and hooks mechanics (though hooks are currently unused here).
