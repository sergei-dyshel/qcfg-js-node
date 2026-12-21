/**
 * @file Build tool of the monorepo, which bundles TypeScript entry points with esbuild.
 *
 *   Builds and watches CLIs and VSCode extensions, and runs scripts and tests. By default it rebuilds
 *   only the bundles that are out of date.
 */

import { jsoncParser } from "@sergei-dyshel/typescript";
import { filterAsync, mapAsync } from "@sergei-dyshel/typescript/array";
import { assert, assertNotNull } from "@sergei-dyshel/typescript/error";
import { expandTemplate } from "@sergei-dyshel/typescript/string";
import * as esbuild from "esbuild";
import { writeFileSync } from "node:fs";
import { chmod, mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { waitForever } from "../../lib/async";
import { exists, isDirectorySync, isFileSync } from "../../lib/filesystem";
import { LogLevel, RootLogger } from "../../lib/logging";
import {
  allOclifCommands,
  Args,
  argsInput,
  BaseCommandWithVerbosity,
  command,
  Flags,
  flagsInput,
  helpGroup,
  OclifHelp,
  restArgs,
  runCli,
  type CommandArgs,
  type CommandFlags,
} from "../../lib/oclif";
import { absPath, pathJoin, relPath, stripExt } from "../../lib/path";
import { NODE_FLAGS_ENV } from "../../lib/process";
import { resolvePackagePath } from "../../lib/resolve-package-path";
import { shlex } from "../../lib/shlex";
import { Subprocess } from "../../lib/subprocess-ns";
import { copyNapiModules, findNapiModules, napiModuleStale, type NapiModule } from "./napi";
export { allOclifCommands, OclifHelp };

const SRC_DIR = "src";
const OUT_DIR = "dist";
const DEFAULT_MAIN_FILE = "main.ts";

const logger = RootLogger.get();

abstract class RootCommand extends BaseCommandWithVerbosity {
  static override baseFlags = flagsInput({
    ...BaseCommandWithVerbosity.baseFlags,
    cwd: Flags.string({
      description: "Directory in which to build (defaults to current directory)",
      char: "C",
      default: () => Promise.resolve(process.cwd()),
    }),
    force: Flags.boolean({
      description: "Force rebuild even if none of dependencies changed",
      char: "f",
    }),
    ...helpGroup("BUILD", {
      tsconfig: Flags.string({
        description: "Path to tsconfig.json file (defaults to tsconfig.json in current directory)",
        char: "t",
      }),
      vscodeMock: Flags.boolean({
        description: "Build executable with VSCode mock module",
        default: false,
      }),
    }),
  });
}

abstract class BaseBuildCommand extends RootCommand {
  declare flags: CommandFlags<typeof BaseBuildCommand>;
  declare args: CommandArgs<typeof BaseBuildCommand>;

  protected targets!: Target[];

  static override baseFlags = flagsInput({
    ...super.baseFlags,
    // BUG: never read, so artifacts are written even with -n, which is also the default
    dry: Flags.boolean({
      description: "Do not overwrite build artifacts",
      char: "n",
      default: true,
    }),
    ...helpGroup("BUILD", {
      vscodeExt: Flags.boolean({
        description: "Build VSCode extension",
        // declared on this side only, since commands without this flag also have --vscode-mock
        default: false,
        exclusive: ["vscode-mock"],
      }),
    }),
  });

  public override async init() {
    await super.init();

    this.targets = this.argv.map(
      (entrypoint) =>
        new Target(entrypoint, {
          ...this.flags,
          addJs: this.flags.vscodeExt,
          executable: !this.flags.vscodeExt,
        }),
    );
  }
}

@command("build")
export class BuildCommand extends BaseBuildCommand {
  declare flags: CommandFlags<typeof BuildCommand>;
  declare args: CommandArgs<typeof BuildCommand>;

  static override summary = "Build target(s)";
  static override strict = false;
  static override aliases = ["b"];

  static override flags = flagsInput({
    analyze: Flags.boolean({
      description: "Analyze metafile",
      char: "a",
      default: false,
    }),
  });

  static override args = argsInput({
    targets: Args.string({
      description: "Target(s) to build",
      required: true,
    }),
  });

  override async run() {
    const targetsToBuild = this.flags.force
      ? this.targets
      : await filterAsync(this.targets, (target) => target.shouldRebuild());
    const context = await createEsbuildContext(targetsToBuild, {
      ...this.flags,
      verbose: this.verbose > 1,
      /** Log level of the message about target being rebuilt */
      rebuildLogLevel: this.flags.force ? LogLevel.INFO : LogLevel.WARN,
    });
    // REFACTOR: reuse this block in all commands
    try {
      await context.rebuild();
    } finally {
      // a context left undisposed keeps the esbuild service, and so the process, running
      await context.dispose();
    }
  }
}

@command("watch")
export class WatchCommand extends BaseBuildCommand {
  declare flags: CommandFlags<typeof WatchCommand>;
  declare args: CommandArgs<typeof WatchCommand>;

  static override summary = "Watch and rebuild target(s)";
  static override strict = false;
  static override aliases = ["w"];

  static override flags = flagsInput({
    run: Flags.string({
      description:
        "Run command after each rebuild " +
        "({out} and {sourceMap} are replaced by the paths of the target and its source map)",
      char: "r",
    }),
  });

  static override args = argsInput({
    targets: Args.string({
      description: "Target(s) to watch",
      required: true,
    }),
  });

  override async run() {
    const context = await createEsbuildContext(this.targets, {
      ...this.flags,
      analyze: false,
      verbose: this.verbose > 1,
      rebuildLogLevel: LogLevel.INFO,
      watch: true,
      watchRun: this.flags.run,
    });
    await context.watch();
    await waitForever();
  }
}

abstract class BaseRunCommand extends RootCommand {
  declare flags: CommandFlags<typeof BaseRunCommand>;

  static override baseFlags = flagsInput({
    ...super.baseFlags,

    ...helpGroup(
      "Run flags",
      flagsInput({
        ifBuilt: Flags.boolean({
          description: "Only run if target was rebuilt. Not relevant with --force.",
        }),
        deleteIfFails: Flags.boolean({
          description:
            "Delete target if run fails, so that --if-built does not skip it next time. " +
            "On by default with --if-built.",
          allowNo: true,
        }),
        debug: Flags.boolean({
          description: "Run in debug mode (--inspect-brk)",
          char: "d",
        }),
        traceWarnings: Flags.boolean({
          description: "Pass --trace-warning to Node",
        }),
      }),
    ),
  });

  protected getNodeCmd() {
    const cmd = ["node", ...getRunNodeArgs(this.flags)];
    if (this.flags.debug) cmd.push("--inspect-brk");
    if (this.flags.traceWarnings) cmd.push("--trace-warnings");
    return cmd;
  }

  /** Whether to delete the target when the run fails. */
  protected get deleteIfFails() {
    return this.flags.deleteIfFails ?? this.flags.ifBuilt ?? false;
  }
}

@command("run")
export class RunCommand extends BaseRunCommand {
  declare flags: CommandFlags<typeof RunCommand>;
  declare args: CommandArgs<typeof RunCommand>;

  static override summary = "Build and run target";
  static override aliases = ["r"];

  static override args = argsInput({
    target: Args.string({
      description: "Target to build and run",
      required: true,
    }),
    ...restArgs({ description: "Run parameters", name: "PARAMS" }),
  });

  override async run() {
    const target = new Target(this.args.target, {
      addJs: false,
      executable: true,
      ...this.flags,
    });
    if (!!this.flags.force || (await target.shouldRebuild())) {
      const context = await createEsbuildContext([target], {
        ...this.flags,
        analyze: false,
        verbose: this.verbose > 1,
        rebuildLogLevel: LogLevel.INFO,
        dry: false,
        vscodeExt: false,
      });
      try {
        await context.rebuild();
      } finally {
        await context.dispose();
      }
    } else if (this.flags.ifBuilt) {
      logger.warn(`'${target.out}' is up to date, not running`);
      return;
    }

    const cmd = this.getNodeCmd();
    const fullCmd = [...cmd, target.out, ...this.argv];
    logger.info("Running: ", shlex.join(fullCmd));
    const result = await Subprocess.run(fullCmd);
    if (result.exitCode !== 0 && this.deleteIfFails) {
      logger.info(`Deleting ${target.out} because command failed`);
      await unlink(target.out);
    }
    process.exitCode = Subprocess.processExitCode(result.process);
  }
}

@command("test")
export class TestCommand extends BaseRunCommand {
  declare flags: CommandFlags<typeof TestCommand>;
  declare args: CommandArgs<typeof TestCommand>;

  static override summary = "Build and run one or multiple tests";
  static override aliases = ["t"];

  static override strict = false;

  static override flags = flagsInput({
    name: Flags.string({
      description: "Name of the test (regex pattern) to run",
      multiple: true,
      char: "n",
    }),
    only: Flags.boolean({
      description: 'Run only tests marked as "only"',
      char: "O",
    }),
    concurrency: Flags.integer({
      description: "Max tests to run in parallel (--test-concurrency node flag)",
      char: "c",
    }),
    // no short flag: `-t` is taken by the inherited `--tsconfig`
    timeout: Flags.integer({
      description:
        "Per-test timeout in seconds, 0 disables (--test-timeout node flag). " +
        "Keeps a stuck test from blocking the whole run.",
      default: 60,
      min: 0,
    }),
    log: Flags.option({
      description: "Log level to use in tests",
      options: ["debug", "info", "warn", "error"] as const,
      char: "l",
    })(),
    testDir: Flags.boolean({
      description: "Run all tests in the same dir instead of create temporary dir for each test",
      char: "T",
    }),
    reporter: Flags.string({
      description: "Test report to use",
      char: "r",
    }),
  });

  static override args = argsInput({
    tests: Args.string({
      description: "Tests to build and run",
    }),
  });

  override async run() {
    if (this.argv.length === 0) {
      logger.warn("No tests specified in command line");
      return;
    }

    const allTests = this.argv.map(
      (entrypoint) =>
        new Target(entrypoint, {
          ...this.flags,
          // node --test requires proper extension with ESM
          addJs: true,
          executable: false,
        }),
    );
    const testsToBuild = this.flags.force
      ? allTests
      : await filterAsync(allTests, (target) => target.shouldRebuild());
    const testsToRun = this.flags.ifBuilt ? testsToBuild : allTests;
    if (testsToRun.length === 0) {
      logger.warn("No tests to run");
      return;
    }
    if (testsToBuild.length > 0) {
      const context = await createEsbuildContext(testsToBuild, {
        ...this.flags,
        analyze: false,
        verbose: this.verbose > 1,
        rebuildLogLevel: LogLevel.INFO,
        dry: false,
        vscodeExt: false,
      });
      try {
        await context.rebuild();
      } finally {
        await context.dispose();
      }
    } else {
      logger.info("No tests to build");
    }

    const cmd = this.getNodeCmd();
    const env: Record<string, string> = {};
    cmd.push("--test");
    if (this.flags.name)
      for (const name of this.flags.name) {
        cmd.push("--test-name-pattern", name);
      }
    if (this.flags.concurrency) cmd.push("--test-concurrency", String(this.flags.concurrency));
    if (this.flags.timeout > 0) cmd.push("--test-timeout", String(this.flags.timeout * 1000));
    if (this.flags.reporter) cmd.push("--test-reporter", this.flags.reporter);
    if (this.flags.only) cmd.push("--test-only");
    if (this.flags.log) env["QCFG_TEST_LOG_LEVEL"] = this.flags.log;
    if (this.flags.testDir) env["QCFG_TEST_USE_TEST_DIR"] = "1";

    cmd.push(...testsToRun.map((test) => test.out));
    logger.info("Running: ", shlex.join(cmd));
    const result = await Subprocess.run(cmd, { env });
    if (result.exitCode !== 0 && this.deleteIfFails) {
      // currently deletes all tests
      // TODO: explore options to save list of failed tests and delete only failed tests
      logger.info(`Deleting built tests that failed`);
      await mapAsync(testsToRun, (test) => unlink(test.out));
    }
    process.exitCode = Subprocess.processExitCode(result.process);
  }
}

@command("products")
export class ProductsCommand extends RootCommand {
  declare flags: CommandFlags<typeof ProductsCommand>;
  declare args: CommandArgs<typeof ProductsCommand>;

  static override summary = "List build products of executable target (without building)";

  static override args = argsInput({
    target: Args.string({
      description: "Target to list build products of",
      required: true,
    }),
  });

  override run() {
    const target = new Target(this.args.target, {
      addJs: false,
      executable: true,
      ...this.flags,
    });
    for (const product of [target.out, target.sourceMapPath]) console.log(product);
    return Promise.resolve();
  }
}

class Target {
  /** Original entrypoint file name */
  entrypoint: string;

  /** Output filename without '.js' extension (will be appended later if needed) */
  outNoExt: string;

  /** Esbuild generates sourcemap with source paths relative to this dir */
  sourceRoot: string;

  constructor(
    src: string,
    private readonly options: {
      /** Add .js extension */
      addJs: boolean;
      /** Make file executable */
      executable: boolean;
      cwd: string;
    },
  ) {
    this.entrypoint = isDirectorySync(src) ? join(src, DEFAULT_MAIN_FILE) : src;
    assert(isFileSync(this.entrypoint), `Entry point ${this.entrypoint} does not exist`);

    // path of source file relative to base (src) directory
    const srcRelPath = relative(SRC_DIR, this.entrypoint);
    assert(!srcRelPath.startsWith(".."), `Entry point ${this.entrypoint} is not in src directory`);

    // path of output file
    const outPath = relative(process.cwd(), join(options.cwd, OUT_DIR, srcRelPath));

    // this is the directory where esbuild would write files if it was given "write: true"
    this.sourceRoot = dirname(join(options.cwd, OUT_DIR, srcRelPath));

    this.outNoExt =
      basename(this.entrypoint) === DEFAULT_MAIN_FILE ? dirname(outPath) : stripExt(outPath);
  }

  get out() {
    return this.options.addJs ? this.outNoExt + ".js" : this.outNoExt;
  }

  get sourceMapPath() {
    return this.outNoExt + ".js.map";
  }

  get metafilePath() {
    return this.outNoExt + ".metafile.json";
  }

  /**
   * Report whether this target's bundle is missing or out of date and needs a rebuild.
   */
  async shouldRebuild() {
    if (!(await exists(this.out))) {
      logger.debug(`'${this.out}' does not exist, rebuild needed`);
      return true;
    }

    if (!(await exists(this.metafilePath))) {
      logger.debug(`${this.metafilePath} does not exist, must rebuild`);
      return true;
    }

    const metafileData = await readFile(this.metafilePath, "utf8");
    let metafile: esbuild.Metafile;
    try {
      metafile = JSON.parse(metafileData) as esbuild.Metafile;
    } catch (err) {
      logger.error(`Failed to parse metafile: ${String(err)}`);
      return true;
    }

    // searching by key in 'outputs' in unreliable, as esbuild adds .js extension even if not asked to
    const metaOut = this.metafileOutput(metafile);

    if (!metaOut) {
      logger.debug(`Entry point ${this.entrypoint} not found in metafile, rebuilding`);
      return true;
    }

    const timestamps = await getInputTimestamps(Object.keys(metaOut.inputs));
    const anyDeleted = timestamps.some((ts) => ts.deleted);
    if (anyDeleted) {
      logger.debug(`Some inputs of ${this.out} were deleted, rebuilding`);
      return true;
    }

    const buildScriptStats = await stat(process.argv[1]);
    const buildScriptTs = buildScriptStats.mtimeMs;

    const stats = await stat(this.out);
    const entryTs = stats.mtimeMs;
    if (buildScriptTs > entryTs) {
      logger.debug(`${this.out} is older than build script, rebuilding`);
      return true;
    }
    const shouldRebuild = timestamps.some((ts) => {
      if (ts.timestampMs! > entryTs) {
        logger.debug(`${this.out} is older than its dependency ${ts.input}, rebuilding`);
        return true;
      }
      return false;
    });
    if (shouldRebuild) return true;

    // binaries are copied after a build, so a rebuild is what restores a missing or stale copy
    for (const module of await this.napiModules(metafile)) {
      if (await napiModuleStale(module, dirname(this.out))) {
        logger.debug(
          `Addon binary ${module.name} is missing or stale next to ${this.out}, rebuilding`,
        );
        return true;
      }
    }

    logger.debug(`${this.out} is up to date`);
    return false;
  }

  /** Addon binaries of the napi-rs packages bundled into this target, to be copied next to it. */
  async napiModules(metafile: esbuild.Metafile): Promise<NapiModule[]> {
    const metaOut = this.metafileOutput(metafile);
    assertNotNull(metaOut, `Entry point ${this.entrypoint} not found in metafile`);
    return findNapiModules(Object.keys(metaOut.inputs), this.options.cwd);
  }

  /** Metafile entry of this target's bundle, `undefined` when the metafile is of another build. */
  private metafileOutput(metafile: esbuild.Metafile) {
    return Object.values(metafile.outputs).find(
      (output) => output.entryPoint && absPath(output.entryPoint) === absPath(this.entrypoint),
    );
  }

  /**
   * Write the bundle, its source map and the metafile to this target's output paths.
   */
  async write(
    metafile: esbuild.Metafile,
    bundle: esbuild.OutputFile,
    sourceMap: esbuild.OutputFile,
    logLevel: LogLevel,
  ) {
    await mkdir(dirname(this.out), { recursive: true });

    const expectedSourceMapAnnotation =
      "//# sourceMappingURL=" + stripExt(basename(this.entrypoint)) + ".js.map";
    let bundleText = bundle.text;
    assert(bundleText.includes(expectedSourceMapAnnotation));
    bundleText = bundleText.replace(
      expectedSourceMapAnnotation,
      () => "//# sourceMappingURL=" + basename(this.sourceMapPath),
    );
    await writeFile(this.out, bundleText);
    if (this.options.executable) {
      await chmod(this.out, 0o755);
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const sourceMapJson = JSON.parse(sourceMap.text);

    // rebase source paths to actual dir of written source map file
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    sourceMapJson.sources = sourceMapJson.sources.map((path: string) => {
      const absPath = join(this.sourceRoot, path);
      return relPath(dirname(this.out), absPath);
    });
    await writeFile(this.sourceMapPath, JSON.stringify(sourceMapJson));

    writeFileSync(this.metafilePath, JSON.stringify(metafile, null, 2));

    logger.log(logLevel, `Built ${this.out}`);
  }
}

/** Imports that esbuild leaves out of every bundle, so that they are resolved at runtime. */
const EXTERNAL_MODULES = [
  // do not create copies of *.node files in dist
  "*.node",
  // bindings does not support ESM and it not convertable
  "bindings",
  // any modules that are used by tools only can be made external
  "esbuild",
  // required but not used by `http-cookie-agent` used by `NodeJS-midway`
  "deasync",
  // oclif inflates bundle by 10MB of typescript, which it doesn't use
  "typescript",
  // es-git binary modules are not necessary as es-git will try to
  // import *.node files directly
  "es-git-*",
];

function getRunNodeArgs(_options: { vscodeMock: boolean }) {
  const nodeArgs = ["--enable-source-maps", "--no-deprecation"];
  return nodeArgs;
}

/**
 * Create the esbuild context that bundles the targets and writes their outputs.
 */
async function createEsbuildContext(
  targets: Target[],
  options: {
    vscodeExt: boolean;
    vscodeMock: boolean;
    tsconfig?: string;
    cwd: string;
    analyze: boolean;
    verbose: boolean;
    watch?: boolean;
    watchRun?: string;
    dry: boolean;
    rebuildLogLevel: LogLevel;
  },
) {
  const nodeArgs = getRunNodeArgs(options);
  const nodeArgsStr = nodeArgs.join(" ");
  // each flag is passed only when its environment variable is set and non-empty
  const envFlagsStr = Object.entries(NODE_FLAGS_ENV)
    .map(([name, flag]) => `\${${name}:+${flag}}`)
    .join(" ");
  // see https://sambal.org/2014/02/passing-options-node-shebang-line/
  const nodeShebang = `#!/bin/bash\n":" //# comment; exec /usr/bin/env node ${nodeArgsStr} ${envFlagsStr} "$0" "$@"`;
  // see https://github.com/evanw/esbuild/issues/1921#issuecomment-3453406735
  const dynamicRequire =
    "import { createRequire } from 'module'; const require = createRequire(import.meta.url)";

  const tsconfigRaw = await getRawTsconfig(options.cwd, options.tsconfig);
  const tsconfig = tsconfigRaw ? undefined : options.tsconfig;

  const external =
    options.vscodeExt || options.vscodeMock ? [...EXTERNAL_MODULES, "vscode"] : EXTERNAL_MODULES;

  const esbuildOptions: esbuild.BuildOptions = {
    absWorkingDir: options.cwd,
    entryPoints: targets.map((t) => t.entrypoint),
    write: false,
    // files are not realy written there
    outdir: OUT_DIR,
    outbase: SRC_DIR,
    entryNames: "[dir]/[name]",
    banner: {
      js: options.vscodeExt ? dynamicRequire : nodeShebang + "\n" + dynamicRequire,
    },
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node24",
    /**
     * Keep `using` declarations native: esbuild lowers them into helper functions for every Node
     * before 25, because Node 24's V8 rejects a bound function as `[Symbol.dispose]` with
     * `TypeError: Symbol(Symbol.dispose) is not a function`. No disposable here binds one.
     */
    supported: { using: true },
    // inline sourcemaps do not work well with remote debugging
    sourcemap: "linked",
    // the sources are not embedded, so a map is about 3 times smaller and faster to load
    sourcesContent: false,
    // needed for json-parser, see https://github.com/microsoft/node-jsonc-parser/issues/57#issuecomment-1634726605
    mainFields: ["module", "main"],
    external,
    tsconfig,
    tsconfigRaw,
    // preserve function and classes names so not to break reflection
    keepNames: true,
    metafile: true,
    minify: options.analyze,
    lineLimit: 100,
    color: true,
    logLevel: options.verbose ? "verbose" : "warning",
    plugins: [...createEsbuildModulePlugins(options), createEsbuildOutputPlugin(targets, options)],
  };

  return esbuild.context(esbuildOptions);
}

/**
 * Create the plugins that change how esbuild resolves and loads modules.
 */
function createEsbuildModulePlugins(options: { vscodeMock: boolean }) {
  const betterSqlite3path = pathJoin(
    dirname(resolvePackagePath("better-sqlite3", process.cwd())!),
    "prebuilds",
    `${process.platform}-${process.arch}.node`,
  );

  const plugins: esbuild.Plugin[] = [
    // better-sqlite3 looks its binary up relative to __dirname, which is undefined in an ESM
    // bundle, so provide the *.node path manually
    createEsbuildReplacerPlugin(
      "better-sqlite3-avoid-dirname",
      /.*node_modules\/better-sqlite3\/lib\/binding.js/,
      (contents) =>
        contents.replaceAll(
          "let DEFAULT_ADDON;",
          () => `let DEFAULT_ADDON = require(${JSON.stringify(betterSqlite3path)});`,
        ),
    ),
    // Oclif decides ESM/CJS based on file extension and defaults to CJS
    // see https://github.com/oclif/oclif/issues/1985
    createEsbuildReplacerPlugin(
      "oclif-isESM-workaround",
      /.*node_modules\/@oclif\/core\/lib\/module-loader.js/,
      (contents) => contents.replaceAll("isESM = isPathModule(filePath)", "isESM = true"),
    ),
  ];

  if (options.vscodeMock) {
    plugins.push({
      name: "vscode-mock",
      setup(build) {
        const vscodePkgPath = resolvePackagePath("@sergei-dyshel/vscode", process.cwd());
        assertNotNull(vscodePkgPath, "Can not determinte path of @sergei-dyshel/vscode");
        build.onResolve({ filter: /^vscode$/ }, () => ({
          path: pathJoin(dirname(vscodePkgPath), "src/mock-vscode.ts"),
        }));
      },
    });
  }

  return plugins;
}

/**
 * Create the plugin that writes the outputs of every build and runs the post-build steps.
 */
function createEsbuildOutputPlugin(
  targets: Target[],
  options: {
    cwd: string;
    analyze: boolean;
    watch?: boolean;
    watchRun?: string;
    rebuildLogLevel: LogLevel;
  },
): esbuild.Plugin {
  return {
    name: "qcfg-build",
    setup: (build) => {
      build.onStart(() => {
        if (options.watch) logger.warn("build started");
      });
      build.onEnd(async (result) => {
        if (result.errors.length > 0) {
          if (options.watch) logger.error("Build finished with errors");
          return;
        }
        if (options.watch) logger.warn("build finished");
        assertNotNull(result.metafile);
        assert(
          result.outputFiles!.length === targets.length * 2,
          "Unexpected number of output files (should be bundled file and source map for each entrypoing)",
        );
        await mapAsync(targets, (target, i) =>
          target.write(
            result.metafile!,
            result.outputFiles![2 * i + 1],
            result.outputFiles![2 * i],
            options.rebuildLogLevel,
          ),
        );
        // in turn, so that a binary copied for one target is up to date for the next in its dir
        for (const target of targets)
          await copyNapiModules(await target.napiModules(result.metafile), dirname(target.out));

        if (options.analyze) {
          const analysis = await esbuild.analyzeMetafile(result.metafile, { color: true });
          logger.warn("Analysis results", analysis);
        }

        if (options.watchRun) {
          for (const target of targets) {
            // without the dollar sign, since the shell expands `${out}` in a double-quoted
            // `--run` argument and a vscode-qcfg task, which expands its command as a JS
            // template literal, fails on it
            const cmd = expandTemplate(
              options.watchRun,
              { out: target.out, sourceMap: target.sourceMapPath },
              { throwWhenNotExist: true, dollar: false },
            );
            logger.info(`Running: ${cmd}`);
            await Subprocess.run(cmd, { shell: true, cwd: options.cwd });
          }
        }
      });
    },
  };
}

function createEsbuildReplacerPlugin(
  name: string,
  filter: RegExp,
  replacer: (_: string) => string,
): esbuild.Plugin {
  return {
    name,
    setup(build) {
      build.onLoad({ filter }, async ({ path: filePath }) => {
        let contents = await readFile(filePath, "utf8");
        contents = replacer(contents);
        return {
          contents,
          loader: "js",
        };
      });
    },
  };
}

async function getInputTimestamps(inputs: string[]) {
  return Promise.all(
    inputs.map(async (input) => {
      try {
        const stats = await stat(input);
        const timestampMs = stats.mtimeMs;
        return { input, timestampMs, deleted: false };
      } catch {
        // assuming file doesn't exist
        return { input, deleted: true };
      }
    }),
  );
}

async function getRawTsconfig(cwd: string, tsconfig = "tsconfig.json") {
  // if tsconfig.json extends another config esbuild sometimes doesn't expand it right and
  // some feature may not work as expected (for example configuring `baseUrl: ${configDir}`
  // in base config). If we detect extended config, we use tsc to recursively expand it
  // and feed it to esbuild as raw JSON.

  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const tsconfigJson = jsoncParser.parse(
    await readFile(join(cwd, tsconfig), "utf8"),
    undefined /* errors */,
    {
      allowTrailingComma: true,
    },
  );
  // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
  return tsconfigJson.extends
    ? (
        await Subprocess.run(["npx", "tsc", "--project", tsconfig, "--showConfig"], {
          cwd,
          stdout: "pipe",
        })
      ).stdout!
    : undefined;
}

void runCli(import.meta.filename, import.meta.dirname, {
  description: "Internal build tool",
});
