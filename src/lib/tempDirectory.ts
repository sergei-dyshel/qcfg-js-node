import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { zod } from "@sergei-dyshel/typescript/zod";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { getConfig, property, section } from "./config";
import { pathJoin, untildify } from "./path";

export interface TempDirectoryOptions {
  /**
   * Directory name prefix.
   *
   * NOTE: {@link TempDirectory.create} appends a path separator, so the prefix effectively names a
   * subdirectory of `base` that must already exist — otherwise creation fails with ENOENT.
   */
  prefix?: string;

  /**
   * Base directory, defaults to the `baseTempDir` configuration property, then to the OS temp
   * directory.
   *
   * NOTE: pass it in a process without a config provider, such as a VSCode extension host: without
   * it, creation reads the configuration and fails with "Config provider not set".
   */
  base?: string;
  /** Whether to keep the directory on dispose */
  keep?: boolean;
}

export class TempDirectory implements AsyncDisposable {
  private constructor(
    readonly name: string,
    private readonly options?: TempDirectoryOptions,
  ) {}

  static async create(options?: TempDirectoryOptions) {
    let name = join(options?.base ?? config.baseTempDir ?? tmpdir(), options?.prefix ?? "");
    // path must end with separator as `mkdtemp` just adds random characters to it as is
    if (!name.endsWith(sep)) name += sep;
    const dir = await mkdtemp(untildify(name));
    return new TempDirectory(dir, options);
  }

  static async with<T>(fn: (path: string) => Awaitable<T>, options?: TempDirectoryOptions) {
    await using tempDir = await TempDirectory.create(options);
    return await fn(tempDir.name);
  }

  async writeFile(filename: string, text: string) {
    const filePath = pathJoin(this.name, filename);
    await writeFile(filePath, text);
    return filePath;
  }

  filePath(filename: string) {
    return pathJoin(this.name, filename);
  }

  /** Removes the directory, unless `keep` option was given. */
  async dispose() {
    if (!this.options?.keep) await rm(this.name, { recursive: true, force: true });
  }

  async [Symbol.asyncDispose]() {
    await this.dispose();
  }
}

export const tempDirectoryConfigSpec = section({
  baseTempDir: property({
    schema: zod.string(),
    description: "Path to prefix directory for temporary files",
  }),
});

const config = getConfig(tempDirectoryConfigSpec);
