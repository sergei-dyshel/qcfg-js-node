import { escapeRegExp } from "@sergei-dyshel/typescript";
import { zod } from "@sergei-dyshel/typescript/zod";
import { copyFile, readdir, readFile, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { resolvePackagePath } from "../../lib/resolve-package-path";
import { exists } from "../../lib/filesystem";
import { RootLogger } from "../../lib/logging";

/** Platforms, as napi-rs names them, whose addon binaries are copied next to a bundle. */
const NAPI_PLATFORMS_PATTERN = String.raw`(darwin|linux)-[^.]+`;
/** Platforms whose addon binary a bundle needs, each one warned about when missing. */
const REQUIRED_NAPI_PLATFORMS = ["darwin-arm64", "darwin-x64", "linux-arm64-gnu", "linux-x64-gnu"];
/** Package of this tool, whose `napi/` directory holds the binaries npm does not install. */
const OWN_PACKAGE_NAME = "@sergei-dyshel/node";
/** Appended to the name of an addon binary whose rpath was patched, see `qcfg-js-vscode`. */
const RPATH_PATCHED_SUFFIX = ".rpath_patched";

const logger = RootLogger.get();

/** Addon binary of a napi-rs package, copied next to a bundle under its own name. */
export interface NapiModule {
  /** Path of the binary in its package or in `napi/`. */
  src: string;

  /** File name of the binary, which its copy next to the bundle keeps. */
  name: string;
}

/**
 * Copy the addon binaries into the directory of the bundle that loads them.
 *
 * A bundled napi-rs loader requires its binary from the bundle's own directory first, and falls
 * back to a platform package in `node_modules`, which a VSCode extension or a CLI copied out of the
 * monorepo does not have. A binary is copied when it is missing or older than its source. A copy
 * loses the marker of a patched rpath, since the new binary has to be patched again; a patched
 * binary is newer than its source, so it is kept as it is.
 */
export async function copyNapiModules(modules: NapiModule[], dir: string) {
  for (const module of modules) {
    if (!(await napiModuleStale(module, dir))) continue;
    const dst = join(dir, module.name);
    await copyFile(module.src, dst);
    await rm(dst + RPATH_PATCHED_SUFFIX, { force: true });
    logger.debug(`Copied addon binary ${module.name} to ${dir}`);
  }
}

/** Whether the copy of the addon binary in the directory is missing or older than its source. */
export async function napiModuleStale(module: NapiModule, dir: string) {
  const dst = join(dir, module.name);
  if (!(await exists(dst))) return true;
  const [srcStats, dstStats] = await Promise.all([stat(module.src), stat(dst)]);
  return dstStats.mtimeMs < srcStats.mtimeMs;
}

/**
 * Find the addon binaries of the napi-rs packages among the inputs of a bundle.
 *
 * The inputs are paths relative to the build directory, as the metafile lists them. The binaries of
 * one package may be spread over the package itself, the platform packages among its optional
 * dependencies that npm installed, and the `napi/` directory of this package, which holds the
 * platforms npm does not install; the first place that has a binary of a name wins.
 *
 * NOTE: esbuild's resolution of the `.node` requires cannot replace this lookup. A loader may
 * require its binary by a computed path, which esbuild never resolves (the tree-sitter language
 * pack does), or by a path where npm installs nothing (es-git does). The `file` loader would also
 * make the require return the binary's path instead of the addon.
 */
export async function findNapiModules(inputs: string[], cwd: string): Promise<NapiModule[]> {
  // package dir of each bundled file: its path up to the name after the last `node_modules/`
  const packageDirs = new Set<string>();
  for (const input of inputs) {
    const index = input.lastIndexOf("node_modules/");
    if (index === -1) continue;
    const segments = input.slice(index + "node_modules/".length).split("/");
    const nameSegments = segments[0].startsWith("@") ? 2 : 1;
    packageDirs.add(
      resolve(cwd, input.slice(0, index), "node_modules", ...segments.slice(0, nameSegments)),
    );
  }

  const ownPackageJson = resolvePackagePath(OWN_PACKAGE_NAME, cwd);
  const napiDir = ownPackageJson ? join(dirname(ownPackageJson), "napi") : undefined;
  const modules = new Map<string, NapiModule>();
  for (const dir of packageDirs) {
    const pkg = await napiPackage(dir);
    if (!pkg) continue;
    const platformDirs = pkg.optionalDependencies
      .map((name) => resolvePackagePath(name, dir))
      .filter((path) => path !== null)
      .map((path) => dirname(path));
    const binaryRegex = new RegExp(
      `^${escapeRegExp(pkg.binaryName)}\\.${NAPI_PLATFORMS_PATTERN}\\.node$`,
    );
    // installed binaries first, since a copy in `napi/` may be of another package version
    for (const sourceDir of [dir, ...platformDirs, ...(napiDir ? [napiDir] : [])]) {
      if (!(await exists(sourceDir))) continue;
      for (const name of await readdir(sourceDir)) {
        // keep each binary of a supported platform from the first directory that has it
        if (!binaryRegex.test(name) || modules.has(name)) continue;
        modules.set(name, { src: join(sourceDir, name), name });
      }
    }
    for (const platform of REQUIRED_NAPI_PLATFORMS) {
      const name = `${pkg.binaryName}.${platform}.node`;
      if (!modules.has(name))
        logger.warn(
          `No addon binary of ${pkg.name} for ${platform}, ` +
            `add ${name} to napi/ of ${OWN_PACKAGE_NAME}`,
        );
    }
  }
  return modules.values().toArray();
}

// PRIVATE

/** Schema of a napi-rs `package.json`, parsed into the fields that locate its addon binaries. */
const napiPackageJsonSchema = zod
  .object({
    name: zod.string(),
    napi: zod.object({ binaryName: zod.string().optional(), name: zod.string().optional() }),
    optionalDependencies: zod.record(zod.string(), zod.string()).default({}),
  })
  .transform(({ name, napi, optionalDependencies }) => ({
    name,

    /**
     * Prefix of the binary file names, which napi-rs follows with the platform and `.node`.
     *
     * Read as napi-rs reads it: from `binaryName`, defaulting to `index`, with the `name` of
     * napi-rs v2 taking precedence when given.
     */
    binaryName: napi.name ?? napi.binaryName ?? "index",

    /** Names of the platform packages, one of which npm installs for the current platform. */
    optionalDependencies: Object.keys(optionalDependencies),
  }));

/** Napi-rs package among the inputs of a bundle. */
type NapiPackage = zod.infer<typeof napiPackageJsonSchema>;

/** Napi-rs packages found so far, by directory, `undefined` for a directory of another package. */
const napiPackages = new Map<string, Promise<NapiPackage | undefined>>();

/** Napi-rs package in the directory, `undefined` for any other package, read once per directory. */
function napiPackage(dir: string): Promise<NapiPackage | undefined> {
  let promise = napiPackages.get(dir);
  if (!promise) {
    /**
     * The promise is cached rather than the package: the build checks every target at once, and
     * targets share most of their packages, so a directory is asked for again before its first read
     * finishes.
     */
    promise = readNapiPackage(dir);
    napiPackages.set(dir, promise);
  }
  return promise;
}

/**
 * Read the `package.json` in the directory, returning the package when it is a napi-rs one.
 */
async function readNapiPackage(dir: string): Promise<NapiPackage | undefined> {
  const path = join(dir, "package.json");
  if (!(await exists(path))) return undefined;
  const parsed = napiPackageJsonSchema.safeParse(JSON.parse(await readFile(path, "utf8")));
  return parsed.success ? parsed.data : undefined;
}
