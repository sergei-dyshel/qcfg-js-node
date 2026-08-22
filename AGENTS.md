# Agent instructions for qcfg-js-node

This is the entry point (prompt) for AI agents when developing code in the `qcfg-js-node` package. Read this file before writing or modifying source in this package.

For monorepo-wide instructions (build system, architecture, conventions), see the root [AGENTS.md](../../AGENTS.md). Also read dependency instructions:

- [packages/qcfg-js-typescript/AGENTS.md](../qcfg-js-typescript/AGENTS.md)

## Package overview

`qcfg-js-node` (`@sergei-dyshel/node`) is the Node.js library layer. It depends on `qcfg-js-typescript` and provides:

- `src/lib/` — Node-specific utilities (filesystem, subprocess, git, logging, path, CLI helpers, config, networking, SSH, etc.). Exported via subpath imports (`@sergei-dyshel/node/git`, `@sergei-dyshel/node/subprocess`, etc.); `src/lib/index.ts` is the `.` entry point.
- `src/tools/` — `qcfg-build` (esbuild-based build tool used by all packages) and `qcfg-resolve-package`. Compile to `dist/tools/` and are declared as `bin` in `package.json`.
- `src/cmd/` — standalone command scripts and demos.
- `src/test/` — test files.

## Key responsibilities

This package bootstraps the monorepo's build system. The `build-prerequisites` task compiles `qcfg-build`, which all other packages depend on. When modifying `src/tools/qcfg-build.ts` or `src/tools/config.ts`, be aware that breaking changes affect every package's build.

## `config.schema.json` is auto-generated

The checked-in `config.schema.json` at the package root is regenerated from the zod-based config specs (`agentHookConfigSpec`, `sygConfigSpec`, `projConfigSpec`, etc. aggregated in [src/lib/config-tools.ts](src/lib/config-tools.ts)) by the `gen-config-schema` mise task, which runs as part of `build` (and therefore `release`). When adding or modifying properties in these specs, **do not edit `config.schema.json` by hand** — run `release` (or `release-all`) and commit the regenerated file alongside your source changes.

## Adding new code

- New Node.js library modules go in `src/lib/`.
- Only Node-specific code belongs here — pure TypeScript utilities belong in `qcfg-js-typescript`.
- Follow the same subpath export pattern: add an entry to `package.json` `exports` for new modules that callers should import directly.
- Use the `-ns` file suffix for namespace re-export wrappers (e.g., `subprocess-ns.ts` re-exports as `export * as Subprocess from "./subprocess"`). Modules with a `-ns.ts` wrapper must be exposed via `index.ts` (`export { Subprocess } from "./subprocess-ns"`), **not** via a `package.json` subpath.

## CLI commands

Rules for executable commands in `src/cmd/` (see the repo-layout section in the root AGENTS.md for the single-file vs folder structure):

- **Call `initCliConfig()` (from `src/lib/cli.ts`) early in `main()`**, before using any config-backed lib module (`TempDirectory`, `getConfig`-based specs, etc.). Without it those modules fail at runtime with `AssertionError: Config provider not set` — this is not caught at compile time.
- **Prefer `Git.Instance` methods over free `Git.*` functions.** Create one instance per command (e.g. `const git = new Git.Instance(...)`) so common options (logging, cwd) are configured in one place and automatically apply to every git call.

### Choosing a CLI parsing framework: optique vs oclif

This package owns two CLI parsing frameworks; the choice applies to CLIs in any package:

- **When adding a new standalone command, ask the user which framework to use** — do not pick one by default.
- **Existing CLIs keep their framework** (`qcfg-build`, `syg`, the `SergeiJsTools` commands are oclif; `agent-hook`, `gita`, `proj` are optique) — do not mix parsers within one CLI.
- Trade-off in brief: [optique](https://optique.dev/) is a combinator-style parser where everything is a value — it shines when the option structure benefits from type-driven composition (unions of option sets, reusable groups). [oclif](https://oclif.io/) is class/decorator-based with a runtime command registry.

## optique commands

[src/lib/optique.ts](src/lib/optique.ts) is the proxy module for [optique](https://optique.dev/) (exposed as the `optique` namespace, conventionally aliased `opt`). **Read [docs/optique.md](docs/optique.md) before writing or modifying any optique-based CLI** — it covers the proxy module, program boilerplate, option declaration, and the subcommand discriminated-union pattern.

## oclif commands

[src/lib/oclif.ts](src/lib/oclif.ts) wraps [oclif](https://oclif.io/) and is the basis for the multi-subcommand CLIs in this monorepo (`qcfg-build`, and the tools in `SergeiJsTools`). **Read [docs/oclif.md](docs/oclif.md) before adding or restructuring any oclif command class** — it covers sharing flags across subcommands via `baseFlags`, the class-layering convention, flag-combination validation, and how to verify commands by running the built binary. Several common mistakes there are invisible to both the type checker and the linter.

## qcfg-build usage notes

- **`npx qcfg-build` only resolves inside the workspace.** When running from an outside directory (e.g. a throwaway repo under `/tmp` during a smoke test), npm falls back to the public registry and fails with 404. To exercise a command out-of-tree, build it first from the package directory (`npx qcfg-build build src/cmd/<name>.ts`) and invoke the produced binary by absolute path.
- Build output for `src/cmd/<name>.ts` lands in `dist/cmd/<name>` (mirroring the source tree), not `dist/<name>`.
