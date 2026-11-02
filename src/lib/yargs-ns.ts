/**
 * NOTE: Should be exported as subpath (packages.json/exports) instead of the root barrel
 * (index.ts), this is an ESM package with an impure top level, so esbuild doesn not tree-shake it.
 */
export * as Yargs from "./yargs";
