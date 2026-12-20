# Agent instructions for qcfg-js-node

This is the entry point (prompt) for AI agents when developing code in the `qcfg-js-node` package. Read this file before writing or modifying source in this package.

For monorepo-wide instructions (build system, architecture, conventions), see the root [AGENTS.md](../../AGENTS.md). Also read dependency instructions:

- [packages/qcfg-js-typescript/AGENTS.md](../qcfg-js-typescript/AGENTS.md)

## Package overview

`qcfg-js-node` (`@sergei-dyshel/node`) is the Node.js library layer. It depends on `qcfg-js-typescript` and provides:

- `src/lib/` — Node-specific utilities, one module per topic (subprocess, git, logging and so on). Exported via subpath imports (e.g. `@sergei-dyshel/node/git`); `src/lib/index.ts` is the `.` entry point.
- `src/tools/` — `qcfg-build` (esbuild-based build tool used by all packages) and `qcfg-resolve-package`. Compile to `dist/tools/` and are declared as `bin` in `package.json`.
- `src/cmd/` — standalone command scripts and demos.
- `src/test/` — test files.

## Key responsibilities

This package bootstraps the monorepo's build system. The `build-prerequisites` task compiles `qcfg-build`, which all other packages depend on. When modifying `src/tools/qcfg-build/`, be aware that breaking changes affect every package's build.

## `config.schema.json` is auto-generated

The checked-in `config.schema.json` at the package root is regenerated from the zod-based config specs (e.g. `projConfigSpec`, all aggregated in [src/tools/config.ts](src/tools/config.ts)) by the `gen-config-schema` mise task, which runs as part of `build` (and therefore `release`). When adding or modifying properties in these specs, **do not edit `config.schema.json` by hand** — run `release` (or `release-all`) and commit the regenerated file alongside your source changes.

A config spec defined in a new `src/lib/` module reaches the schema only once it is spread into `allConfigSpec` in [src/tools/config.ts](src/tools/config.ts). A spec left out compiles, lints, and works at runtime but never appears in `config.schema.json`.

## Adding new code

- New Node.js library modules go in `src/lib/`.
- Only Node-specific code belongs here — pure TypeScript utilities belong in `qcfg-js-typescript`.
- Follow the same subpath export pattern: add an entry to `package.json` `exports` for new modules that callers should import directly.
- Use the `-ns` file suffix for namespace re-export wrappers (e.g., `subprocess-ns.ts` re-exports as `export * as Subprocess from "./subprocess"`). Follow `How to expose a module` in [packages/qcfg-js-typescript/AGENTS.md](../qcfg-js-typescript/AGENTS.md) for package-level namespace exports and the package-local exception.
- **Wrappers for external shell commands go in `src/lib/shell/`, one file per command, re-exported from its `index.ts`** (the `@sergei-dyshel/node/shell` subpath). When the argv depends on the wrapper's options, build it with `Cmd.build` over a schema of the command's long options rather than hard-coding flags; a fixed argv that no option affects (e.g. `ps`) is written literally, since a schema would only restate constant flags. Name each field of the wrapper's options after the long option it sets, and pass the options object to `Cmd.build` as is, spread under the flags the wrapper sets itself (`{ ...options, summarize: true }`), rather than copying it field by field. `Cmd.build` reads only the fields its schema declares, so a field such as `sudo` or `cwd` is skipped. Accept `sudo?: boolean` when the command may need it, and parse the output into a typed value instead of returning raw text. Use `node:fs` for filesystem operations the current process can perform itself; the wrapper exists for what needs `sudo` or has no Node equivalent.
- **Pass a flag to a command wrapper through its options, not in its argument list.** When the wrapper lacks the option, add it to the wrapper's schema, as `stash` in [src/lib/git/all.ts](src/lib/git/all.ts) takes `message` and `quiet`. A revision argument that only looks like an option, such as `--not` or `--remotes` of `git log`, stays among the arguments, since its position among the revisions matters.
- **Parse a command's output in its wrapper, not in the caller.** When a caller needs a value that the output holds, add a function that returns it beside the raw one, as `lsFiles` returns the paths that `lsFilesRaw` prints in [src/lib/git/all.ts](src/lib/git/all.ts).
- **Sleep with `abortSignalContext.setTimeoutPromise`, not `node:timers/promises`**, in any loop that waits or polls: it respects the abort signal `OnTerminate.install()` puts in the async context, so Ctrl-C cancels the wait instead of the process hanging until the timer fires. `asyncWait` and `asyncRetry` already do. Prefer them over a hand-written polling loop. Once the signal has fired, every such wait rejects at once — code that must still wait after a termination request (e.g. for a child to exit after being sent SIGTERM) calls `OnTerminate.clearSignal()` first. To ask before terminating at all, set `OnTerminate.setConfirm(fn)` around the operation and reset it after; a declined signal is swallowed and the operation continues.
- **Inside an `await using` scope, `return await` the call that uses the disposable, never a bare `return`.** A bare `return promise` leaves the scope, which disposes the resource (e.g. removes a `TempDirectory`) while the returned promise is still running against it. `lint` reports the omission as `@typescript-eslint/return-await` (`Returning an awaited promise is required in this context`), so treat that warning as a bug, not as style.
- **Replace the process with `process.execve(await which(cmd), [cmd, …args])`, never a bare command name.** Node's `execve` calls the libc `execve(2)`, which does not search `PATH` — unlike `child_process.spawn` — and a lookup failure is a hard `ENOENT` abort, not a thrown error. `which` from `@sergei-dyshel/node/path` resolves the binary first and fails with a readable message when it is missing.

## File logging

**File logging** goes through `FileLogHandler.create(path, options)` from `@sergei-dyshel/node/logging` — it opens the file and wires the appender. Do not hand-assemble `new ConsoleAppender({ filehandle: await open(...) })`.

## Log calls

**Interpolate a scalar or a short string into the log message, and pass a combination of several values in the log call's `args`**, e.g. ``logger.trace(`getChildren cached=${cached}`, { label, id, resourceUri })`` for the fields of a tree item.

**A library module logs through its own `const logger = new ModuleLogger()`, and only a command uses `RootLogger.get()`.** A module logger puts the module's name, the file name unless `name` is given, in every log record, so a library's lines can be told apart from the command's. Pass `name` only when it differs from the file name.

## CLI commands

Rules for executable commands in `src/cmd/` (see the repo-layout section in the root AGENTS.md for the single-file vs folder structure):

- **Call `initCliConfig()` (from `src/lib/cli.ts`) early in `main()`**, before using any config-backed lib module (e.g. `TempDirectory`). Without it those modules fail at runtime with `AssertionError: Config provider not set` — this is not caught at compile time.
- **A config file names each setting by its full dotted key**, e.g. `{"agentHook.sessionLock": true}`. A nested object such as `{"agentHook": {"sessionLock": true}}` is silently ignored, and the setting keeps its default.
- **To smoke-test a setting, write a `.qcfg.json` into a scratch directory and run the built command from there with `QCFG_JS_CONFIG_PATH` unset.** `initCliConfig()` reads `.qcfg.json` from the current directory and each of its parents, then the config files that variable lists. With the variable set, the user's own config supplies every setting the scratch file leaves out, so a scratch file that sets nothing can look like it works.
- **Prefer `Git.Instance` methods over free `Git.*` functions.** Create one instance per command (e.g. `const git = new Git.Instance(...)`) so common options (logging, cwd) are configured in one place and automatically apply to every git call.
- **`opt.configureLogging(options)` defaults to `WARN`**, so a CLI's `logger.info` progress lines are hidden until the user passes `-v`. For a tool whose primary output is such lines — commands about to run, files written — pass `{ baseLogLevel: LogLevel.INFO }` and let `-v` unlock `DEBUG`. **A `--dry-run` flag prints at the level the CLI shows by default**, never at `DEBUG`: printing the command is the flag's whole output, so a dry run that needs `-v` to show anything is broken. Build the printed line with `joinCommand` so quoting survives a copy-paste.
- **Use `isTTY()` from `@sergei-dyshel/node/terminal` to decide whether to prompt the user, never a single stream's `.isTTY`.** `isTTY()` holds only when stdin, stdout and stderr are all a terminal, and `confirm` and `select` check it before asking. A caller that checks one stream goes on to ask when only another stream is redirected (e.g. `echo y | cmd`), and the prompt then returns its `whenNoTTY` answer or throws `NoTTYError` instead of asking. To skip a question without a terminal, pass `whenNoTTY` to the prompt rather than guarding the call with `isTTY()`. For a decision about one stream alone, such as the width of its output, call `isTTY(stream)`, which checks only that stream and returns `false` off a terminal. Pass that, never the stream's `.isTTY`, wherever the value is used rather than tested: `.isTTY` is `undefined`, not `false`, off a terminal, although Node's types declare it `boolean`, so an option that takes `undefined` as its default turns on (e.g. `showHeader` of `formatTable`).
- **Verify an interactive prompt by driving the CLI in a pseudo-terminal.**
- **Do not export from a `src/cmd/` command for other packages to import.** `src/cmd/` files are CLI entry points, not a public surface. When logic beside a command needs to be shared with another package (or another command), move it into a `src/lib/` module and expose it the normal way (subpath or `index.ts` re-export); the command then imports it from there too. `src/lib/index.ts` must never re-export from `src/cmd/`.

### Choosing a CLI parsing framework: optique vs oclif

This package owns two current CLI parsing frameworks; the choice applies to CLIs in any package:

- **When adding a new standalone command, ask the user which framework to use** — do not pick one by default.
- **Existing CLIs keep their framework** (`qcfg-build` is oclif and `proj` is optique, for example) — do not mix parsers within one CLI. Check the imports of the CLI you are editing rather than guessing.
- **A CLI built on the `Yargs` namespace (`src/lib/yargs.ts`) is legacy.** Never write a new CLI with it, and do not add yargs options to one. When a task touches a yargs CLI, propose migrating it to optique before extending it. The `Existing CLIs keep their framework` rule above covers optique and oclif only.
- Trade-off in brief: [optique](https://optique.dev/) is a combinator-style parser where everything is a value — it shines when the option structure benefits from type-driven composition (e.g. unions of alternative option sets). [oclif](https://oclif.io/) is class/decorator-based with a runtime command registry.

## optique commands

[src/lib/optique.ts](src/lib/optique.ts) is the proxy module for [optique](https://optique.dev/) (exposed as the `optique` namespace, conventionally aliased `opt`). **Read [docs/optique.md](docs/optique.md) before writing or modifying any optique-based CLI** — it covers the proxy module, program boilerplate, option declaration, and the subcommand discriminated-union pattern.

## oclif commands

[src/lib/oclif.ts](src/lib/oclif.ts) wraps [oclif](https://oclif.io/) and is the basis for the multi-subcommand CLIs in this monorepo (e.g. `qcfg-build`). **Read [docs/oclif.md](docs/oclif.md) before adding or restructuring any oclif command class** — it covers sharing flags across subcommands via `baseFlags`, the class-layering convention, flag-combination validation, and how to verify commands by running the built binary. Several common mistakes there are invisible to both the type checker and the linter.

## Upstream documentation snapshots

`docs/oclif-official.md` and `docs/optique-official.md` are verbatim knowledge-base snapshots assembled from the upstream oclif and optique docs. Each carries a maintenance header describing how it is regenerated from source — do **not** hand-edit their prose or code blocks (this includes reflowing, adding code-fence languages, and running `markdownlint --fix`); regenerate from upstream instead. They are excluded from `lint-md` via `ignores` in this package's `.markdownlint-cli2.jsonc`, and from `format-check` and `format-write` via its `.prettierignore`.

## Native addons (napi-rs packages)

A napi-rs package (e.g. the tree-sitter language pack) loads a `.node` binary per platform. **`qcfg-build build` copies the binaries of every napi-rs package a bundle imports next to the bundle, for the darwin and linux platforms**, from the package, its installed platform packages and this package's `napi/` directory, which holds the platforms npm does not install on the build machine. A missing binary of a required platform is a `No addon binary of <package> for <platform>` warning of the build: download it from the package's release and add it to `napi/`. **Inside a VSCode extension, import the addon through the `@sergei-dyshel/vscode` wrapper of its proxy module** (`@sergei-dyshel/vscode/tree-sitter`, not `@sergei-dyshel/node/tree-sitter`): the wrapper patches the binary's rpath for a VSCode server that runs on a custom glibc before the addon loads. Its only Linux glibc requirement is the binary's own; check it with `strings <binary>.linux-x64-gnu.node | grep -o 'GLIBC_[0-9.]*' | sort -uV | tail -1`.

## qcfg-build usage notes

- **`npx qcfg-build` only resolves inside the workspace.** When running from an outside directory (e.g. a throwaway repo under `/tmp` during a smoke test), npm falls back to the public registry and fails with 404. To exercise a command out-of-tree, build it first from the package directory (`npx qcfg-build build src/cmd/<name>.ts`) and invoke the produced binary by absolute path.
- Build output for `src/cmd/<name>.ts` lands in `dist/cmd/<name>` (mirroring the source tree), not `dist/<name>`. A folder-based command's `src/cmd/<name>/main.ts` lands in `dist/cmd/<name>` too, as a single file, so `dist/cmd/<name>/main` fails with `Not a directory`. `npx qcfg-build products <entry>` prints the built binary's path, followed by its source map's.
- **A throwaway script that imports package source goes under `src/test/` and runs with `npx qcfg-build run src/test/<name>.ts`; delete it afterwards.** `qcfg-build run` rejects an entry point elsewhere with `Entry point <path> is not in src directory`, so a script under `/tmp` or fed on stdin does not run, and `node -e 'import("./src/x.ts")'` fails with `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX` on the source. To run the probe from another directory, build it with `npx qcfg-build build` and invoke `dist/test/<name>` by absolute path. Its build outputs under `out/test/` and `dist/test/` stay behind too, so delete them with the script. Both directories are ignored by git, so `git status` does not show them, and a stale `dist/test/<name>` passes an existence check in a later build step.
- **To find out what a bundle contains and why, or to shrink one, follow the [`bundle-size`](../../agents/skills/bundle-size/SKILL.md) skill.** It covers reading the metafiles `qcfg-build` writes next to its outputs, measuring a module's load-time cost, and which exposure change fixes which cause.
