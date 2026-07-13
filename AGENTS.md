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
