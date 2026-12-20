import { assert, assertNotNull } from "@sergei-dyshel/typescript/error";
import { canBeUndefined } from "@sergei-dyshel/typescript/types";
import { zod } from "@sergei-dyshel/typescript/zod";
import type { ChildProcess } from "node:child_process";
import { type FileHandle, open } from "node:fs/promises";
import { getConfig, property, section } from "./config";
import { isDirectory } from "./filesystem";
import { LogLevel, ModuleLogger } from "./logging";
import { pathJoin } from "./path";
import { shlex } from "./shlex";
import { writeStream } from "./stream";
import { Subprocess } from "./subprocess-ns";
import { TempDirectory } from "./temp-directory";

const logger = new ModuleLogger();

// REFACTOR: move all stuff into Output
export const NO_VIEWER = "-";

export function openViewer(path: string, viewer: string) {
  if (viewer === NO_VIEWER) {
    return;
  }
  const cmdStr = viewer;
  assertNotNull(cmdStr, "Default viewer is not defined in config");
  const cmd = shlex.split(cmdStr);
  logger.debug(`Opening viewer: ${cmdStr} ${path}`);
  cmd.push(path);
  return Subprocess.run(cmd);
}

/**
 * Helper class for command-line programs that can write output to stdout/file and optionally pipe
 * through filter/transformer command
 */
export class Output implements AsyncDisposable {
  static readonly NO_OUTPUT = "-";

  private firstWrite = true;

  /**
   * Final destination output stream, either passed from outside or created from file
   */
  private dstStream!: NodeJS.WritableStream;

  private constructor(
    stream?: NodeJS.WritableStream,
    private readonly viewer?: string,
    private readonly filter?: ChildProcess,
    readonly filePath?: string,
    public file?: FileHandle,
    private readonly startViewerOnFirstWrite?: boolean,
  ) {
    if (stream) {
      assert(file === undefined);
      this.dstStream = stream;
    } else {
      assertNotNull(file);
      this.recreateFileStream();
    }
  }

  private recreateFileStream() {
    assertNotNull(this.file);
    // will be undefined when called in constructor
    if (this.filter && canBeUndefined(this.dstStream)) {
      this.filter.stdout!.unpipe(this.dstStream);
      this.dstStream.end();
    }
    this.dstStream = this.file.createWriteStream({
      // does seek(0) on fd
      start: 0,
      autoClose: false,
      // buffer size
      highWaterMark: 4096,
    });
    if (this.filter) {
      this.filter.stdout!.pipe(this.dstStream, { end: false });
    }
  }

  /** Should be called on first output to stream */
  private start() {
    if (!this.firstWrite || !(this.startViewerOnFirstWrite ?? true)) return;
    this.firstWrite = false;
    if (this.viewer && this.filePath) {
      this.runViewer();
    }
  }

  get stream() {
    return this.filter ? this.filter.stdin! : this.dstStream;
  }

  runViewer() {
    if (this.filePath && this.viewer) void openViewer(this.filePath, this.viewer);
  }

  async write(buffer: Uint8Array | string, unfiltered?: boolean) {
    await writeStream(unfiltered ? this.dstStream : this.stream, buffer);
    this.start();
  }

  async truncate() {
    assertNotNull(this.file);
    await this.file.sync();
    await this.file.truncate(0);
    this.recreateFileStream();
    // this approach doesn't properly work with filter process, probably because
    // of the buffering along the output pipeline
  }

  async dispose() {
    if (this.filter) {
      this.filter.stdin!.end();
      if (this.filter.exitCode === null) {
        // if process already finished, the event will never happen and node process just exit
        await new Promise<void>((resolve) => {
          this.filter?.on("close", () => resolve());
        });
      }
    }
    if (this.file) {
      try {
        await this.file.sync();
        await this.file.close();
      } catch {
        // swallow file errors (if it's closed already)
      }
    }
  }

  /**
   * Create an output to stdout or to a file chosen from the options, through the filter if given.
   */
  static async create(options: {
    /**
     * Output filename parameter as passed to CLI flags. Special value "-" forces output to stdout.
     *
     * A bare file name is created in a new temporary directory, and its path is logged as a
     * warning. A name containing a `/` is used as is, and an existing directory receives
     * `defaultFilename`.
     */
    output?: string;
    /** Default output filename when flag is not given to CLI */
    defaultFilename: string;
    /** Viewer command */
    viewer?: string;
    /** Filter command */
    filter?: string;
    /** Start viewer on first write, false by default */
    startViewerOnFirstWrite?: boolean;
  }): Promise<Output> {
    const viewer = options.viewer ?? config.viewer;
    const toStdout =
      options.output === this.NO_OUTPUT ||
      (options.output === undefined && (!viewer || !process.stdout.isTTY));

    let filterProc: ChildProcess | undefined;
    if (options.filter) {
      const filter = options.filter;
      logger.debug(`Piping through filter: ${filter}`);
      filterProc = Subprocess.run(shlex.split(filter), {
        stdin: "pipe",
        stdout: toStdout ? undefined : "pipe",
        // otherwise uncaught abort signal will crash entire process
        signal: null,
      }).child;
    }

    if (toStdout) {
      const logLevel = options.output === this.NO_OUTPUT ? LogLevel.DEBUG : LogLevel.INFO;
      logger.log(logLevel, "Writing to stdout");
      return new Output(process.stdout, viewer, filterProc);
    }

    const path = await (async () => {
      let filename: string;
      let dirname: string | undefined = undefined;
      if (options.output) {
        if (await isDirectory(options.output)) {
          dirname = options.output;
          filename = options.defaultFilename;
        } else if (options.output.includes("/")) return options.output;
        else filename = options.output;
      } else {
        filename = options.defaultFilename;
      }
      dirname ??= (await TempDirectory.create()).name;
      return pathJoin(dirname, filename);
    })();
    const file = await open(path, "w");
    // if output filename may be needed by user, increase level
    const fileLogLevel = path === options.output ? LogLevel.INFO : LogLevel.WARN;
    logger.log(fileLogLevel, `Writing to file ${path}`);
    return new Output(
      undefined /* stream */,
      viewer,
      filterProc,
      path,
      file,
      options.startViewerOnFirstWrite,
    );
  }

  static async createFile(path: string) {
    const file = await open(path, "w");
    return new Output(
      undefined /* file */,
      undefined /* viewer */,
      undefined /* filterProc */,
      path,
      file,
    );
  }

  async [Symbol.asyncDispose]() {
    await this.dispose();
  }
}

export const viewerConfigSpec = section({
  viewer: property({
    schema: zod.string(),
    description: "Default GUI viewer command",
  }),
});

const config = getConfig(viewerConfigSpec);
