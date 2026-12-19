import { extendsType } from "@sergei-dyshel/typescript/types";
import yargs, { type Argv, type Options } from "yargs";
import { hideBin } from "yargs/helpers";
import { logError, LogHandler, LogLevel, LogLevels, registerLogHandlers } from "./logging";
import { OnTerminate } from "./process";

export type { Argv, InferredOptionTypes } from "yargs";

/** Create default yargs instance */
export function create(options?: {
  /**
   * Use commands (true by default)
   */
  commands?: boolean;

  /**
   * Should parsing stop at the first text argument? This is similar to how e.g. ssh parses its
   * command line. Default is `false`
   */
  haltAtNonOptions?: boolean;

  /**
   * Add command for completion script generation. Default is `true`
   */
  completion?: boolean;

  /**
   * Should a group of short-options be treated as boolean flags? Default is `true`
   *
   * Must be set to false to enable short options with value to work without space e.g.
   * `-o<output>`.
   */
  shortOptionGroups?: boolean;

  /**
   * Do not add default handler
   */
  noFail?: boolean;
}) {
  let y = yargs(hideBin(process.argv));

  // hide type names, not documented or typed yet
  // see https://github.com/yargs/yargs/issues/792
  // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
  y = (y as any).usageConfiguration({
    "hide-types": true,
  }) as Argv;

  if (options?.commands ?? true) {
    y = y.demandCommand().recommendCommands();
  }

  y = y
    .strict()
    // .usageConfiguration({'hide-types': true})
    .parserConfiguration({
      "strip-aliased": true,
      "parse-numbers": false,
      // not sure this one needed
      "parse-positional-numbers": false,
      "short-option-groups": options?.shortOptionGroups ?? true,
      "halt-at-non-option": options?.haltAtNonOptions,
    });

  if (!options?.noFail) {
    y = y.fail((msg, err, _yargs) => {
      defaultFail(msg, err);
    });
  }

  if (options?.completion ?? true) {
    y = y.completion();
  }

  return y;
}

export function defaultFail(msg: string, err: Error, options?: { verbose?: boolean }) {
  // XXX: `process.exit()` here runs during yargs arg parsing (no user streams open yet),
  // and yargs itself calls `process.exit(1)` right after this callback returns anyway.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (err) {
    if (OnTerminate.killIfCausedBy(err)) return;
    logError(err, {
      hideName: !options?.verbose,
      hideStack: !options?.verbose,
      showData: options?.verbose,
    });
    if (process.exitCode === undefined) process.exitCode = 1;
    // eslint-disable-next-line unicorn/no-process-exit -- see the XXX above
    process.exit();
  }
  process.stderr.write(msg + "\n");
  // eslint-disable-next-line unicorn/no-process-exit -- see the XXX above
  process.exit(1);
}

/** For use in commands that don't need builder argument */
export const emptyBuilder = (y: Argv) => y;

export const opt = extendsType<Options>();

/** Type-checking wrapper for options */
export const options = extendsType<Record<string, Options>>();

/** Verbosity options that can be used multiple times */
export const verbose = options({
  verbose: { type: "boolean", alias: "v", count: true, describe: "Verbosity level" },
});

export function addVerbose<T>(yargs: Argv<T>, options?: { baseLogLevel?: LogLevel }) {
  return yargs.options(verbose).middleware((opts) => {
    registerLogHandlers(
      new LogHandler({
        level: LogLevels.addVerbosity(options?.baseLogLevel ?? LogLevel.WARN, opts.verbose),
      }),
    );
  });
}
