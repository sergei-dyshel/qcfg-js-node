/**
 * Import-related utilities
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// REFACTOR: use memoize
let globalRoot: string;

/**
 * Get location of global
 */
export function getGlobalRoot() {
  if (!globalRoot) {
    // TODO: move to subprocess module when it has spawnSync
    const result = spawnSync("npm", ["root", "-g"], { stdio: "pipe", encoding: "utf8" });
    globalRoot = result.stdout.trim();
  }
  return globalRoot;
}

function isModuleNotFound(err: unknown) {
  return typeof err === "object" && (err as NodeJS.ErrnoException).code === "ERR_MODULE_NOT_FOUND";
}

/**
 * Import external (global) module.
 *
 * Basically wrapper over `import` but helps avoid unnecessary lint decorations.
 */
export async function importGlobalModule<T>(name: string) {
  return (await import(name)) as T;
}

/**
 * Basically check if module can be imported without importing it
 */
export function canResolveModule(name: string) {
  try {
    import.meta.resolve(name);
    return true;
  } catch (err) {
    if (isModuleNotFound(err)) {
      return false;
    }
    throw err;
  }
}

let globalImportsAllowed = false;

/**
 * Use import hooks to allow importing global node_modules
 */
export function allowGlobalImports() {
  if (globalImportsAllowed) return;

  registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (err) {
        const fullPath = join(getGlobalRoot(), specifier);
        if (existsSync(fullPath)) {
          return { url: pathToFileURL(fullPath).href, shortCircuit: true };
        }
        throw err;
      }
    },
  });

  globalImportsAllowed = true;
}
