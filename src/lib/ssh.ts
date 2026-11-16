import { deepMerge } from "@sergei-dyshel/typescript/deep-merge";
import { fail } from "@sergei-dyshel/typescript/error";
import { omit } from "@sergei-dyshel/typescript/object";
import type { FunctionWithArgs, Tail } from "@sergei-dyshel/typescript/types";
import * as Fs from "node:fs/promises";
import { normalize } from "node:path";
import { Cmd } from "./cmdline-builder-ns";
import { joinCommand, logRun, type Command, type RunLogOptions } from "./runner";
import { shlex } from "./shlex";
import { Subprocess } from "./subprocess-ns";

export const LOCALHOST = "localhost";

export class Instance {
  constructor(
    readonly host: string,
    readonly sshOptions?: RunCommandOptions,
  ) {}

  run(command: Command, options?: RunCommandOptions) {
    return runCommand(this.host, command, deepMerge(this.sshOptions, options));
  }

  writeFile = this.wrap(writeFile);
  readFile = this.wrap(readFile);

  runner() {
    return runner(this.host, this.sshOptions);
  }

  // TYPING: only accept valid functions
  private wrap<F extends FunctionWithArgs>(fn: F) {
    return ((...args: Tail<Parameters<F>>) => {
      // `args` is missing first argument from `fn` signature, so last argument is `fn.length - 2
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      args[fn.length - 2] = deepMerge(this.sshOptions, args[fn.length - 2]);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return fn(this.host, ...args);
    }) as (...args: Tail<Parameters<F>>) => ReturnType<F>;
  }
}
export interface Config {
  /** https://www.mankier.com/5/ssh_config#ProxyCommand */
  ProxyCommand?: string;

  /** Specifies whether user authentication based on GSSAPI is allowed. The default is no. */
  GSSAPIAuthentication?: boolean;

  /** https://www.mankier.com/5/ssh_config#StrictHostKeyChecking */
  StrictHostKeyChecking?: "ask" | "accept-new" | boolean;

  /** https://www.mankier.com/5/ssh_config#UserKnownHostsFile */
  // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
  UserKnownHostsFile?: string | "none";

  /** https://www.mankier.com/5/ssh_config#ControlPersist */
  ControlPersist?: number | boolean;

  /** https://www.mankier.com/5/ssh_config#ServerAliveInterval */
  ServerAliveInterval?: number;

  /** https://www.mankier.com/5/ssh_config#ServerAliveCountMax */
  ServerAliveCountMax?: number;

  /** https://www.mankier.com/5/ssh_config#BatchMode */
  BatchMode?: boolean;

  /** https://www.mankier.com/5/ssh_config#ConnectTimeout */
  ConnectTimeout?: number;

  /**
   * Same as `-f` flag.
   *
   * https://www.mankier.com/5/ssh_config#ForkAfterAuthentication
   */
  ForkAfterAuthentication?: boolean;
}

export const WEAK_AUTH_SSH_CONFIG: Config = {
  GSSAPIAuthentication: false,
  StrictHostKeyChecking: false,
  UserKnownHostsFile: "none",
};

export type RunOptions = Cmd.Data<typeof sshSchema> & {
  config?: Config;
} & {
  /**
   * Logging options for command run via SSH.
   *
   * To log full SSH command line pass options to `run` or `runner`.
   */
  log?: RunLogOptions;

  /** Runner used to execute the SSH subprocess. Defaults to {@link Subprocess.run}. */
  runner?: Subprocess.Runner;
  /** Options forwarded to the underlying subprocess runner (cwd, env, stdio, etc.). */
  run?: Subprocess.RunOptions;
};

/**
 * Run SSH interactively or execute a command
 */
export function run(host: string, command?: Command, options?: RunOptions) {
  const params = Cmd.build(sshSchema, options);
  const configParams = sshConfigToParams(options?.config);
  const cmd = [
    "ssh",
    ...params,
    ...configParams,
    host,
    ...(typeof command === "string" ? [command] : (command ?? [])),
  ];
  if (command) logRun(command, options?.log);
  return (options?.runner ?? Subprocess.run)(cmd, options?.run);
}

export type RunCommandOptions = {
  /** Directory to change on remote before executing rest of command */
  cwd?: string;
  /** Shell file to source before executing command */
  source?: string;
} & RunOptions;

/**
 * Wraps over {@link run} and supports more options.
 *
 * The command is run through the remote login shell as one shell-quoted line, so its arguments
 * survive the trip whole. The setup steps are chained with `&&`, so the command does not run when
 * sourcing the file or changing the directory fails.
 */
export function runCommand(host: string, command: Command, options?: RunCommandOptions) {
  logRun(command, options?.log);
  const steps: string[] = [];
  if (options?.source) steps.push(`source ${quotePath(options.source)}`);
  if (options?.cwd) steps.push(`cd ${quotePath(options.cwd)}`);
  steps.push(joinCommand(command, false /* shell */));
  return run(host, steps.join(" && "), omit(options, "log"));
}

/**
 * Create {@link Subprocess.Runner} to run commands over SSH that can be passed to any function
 * accepting generic runner (e.g. Git).
 */
export function runner(host: string, sshOptions?: RunCommandOptions): Subprocess.Runner {
  return (command, options) => {
    // SSH always executes the remote command through a login shell, so a `shell: true` request
    // from the caller is honored by collapsing the command to a single string up front.
    const joined = options?.shell ? joinCommand(command, true /* shell */) : command;
    return runCommand(
      host,
      joined,
      // `log` parameter given in Subprocess.RunOptions  will be used to log SSH command itself and not full shell line
      deepMerge(sshOptions, { log: options?.log }, { run: omit(options, "log") }),
    );
  };
}

/**
 * Similar to {@link Fs.writeFile}, write file over SSH. Uses `cat`
 */
export async function writeFile(
  host: string,
  path: string,
  text: string,
  options?: {
    /**
     * Similiar to `mode` parameter to {@link Fs.writeFile} but always changes permissions with chmod
     * if given (not just on new file)
     */
    mode?: number;
  } & RunCommandOptions,
) {
  await runCommand(host, `cat >${path}`, deepMerge(options, { run: { input: text, check: true } }));
  if (options?.mode) await runCommand(host, ["chmod", options.mode.toString(8), path], options);
}

/**
 * Similar to {@link Fs.readFile}, read file contents over SSH. Uses `cat`.
 */
export async function readFile(host: string, path: string, options?: RunCommandOptions) {
  const result = await runCommand(
    host,
    `cat ${path}`,
    deepMerge(options, { run: { stdout: "pipe", check: true } }),
  );
  return result.stdout!;
}

/**
 * Similar to {@link normalize}, but handles ssh paths.
 *
 * Like `normalize`, preserves trailing backslash.
 */
export function normalizePath(sshPath: string) {
  if (sshPath.includes(":")) {
    const [prefix, path] = sshPath.split(":", 2 /* limit */);
    return [prefix, normalize(path)].join(":");
  }
  return normalize(sshPath);
}

/**
 * @returns Whether host is reachable over SSH
 */
export async function ping(
  host: string,
  options?: {
    /** Throw exception if SSH fails */
    check?: boolean;
  },
): Promise<boolean> {
  const result = await run(host, "echo", {
    forkAfterAuth: true,
    quiet: true,
    config: { BatchMode: true },
    run: { stdin: "ignore", stdout: "ignore", stderr: "ignore", check: options?.check },
  });
  return result.exitCode === 0;
}

const sshSchema = Cmd.schema({
  quiet: Cmd.boolean({ custom: "-q" }),
  key: Cmd.string({ custom: "-i" }),
  port: Cmd.number({ custom: "-p" }),
  tty: Cmd.boolean({ custom: "-t" }),
  jumpHost: Cmd.string({ custom: "-J" }),
  logFile: Cmd.string({ custom: "-E" }),
  configFile: Cmd.string({ custom: "-F" }),
  forkAfterAuth: Cmd.boolean({ custom: "-f" }),
});

function configValueToString(val: unknown) {
  if (typeof val === "boolean") return val ? "yes" : "no";
  if (typeof val === "string") return val;
  if (typeof val === "number") return val.toString();
  fail(`Unsupported SSH config value type: ${typeof val}`, val);
}

function sshConfigToParams(config?: Config) {
  return Object.entries(config ?? {}).flatMap(([key, value]) => [
    "-o",
    `${key}=${configValueToString(value)}`,
  ]);
}

/**
 * Quote a path for the remote shell, leaving a leading `~` unquoted so the shell still expands it.
 */
function quotePath(path: string) {
  const match = /^(~[^/]*)(\/.*)?$/.exec(path);
  if (!match) return shlex.quote(path);
  const rest = match.at(2);
  return match[1] + (rest ? shlex.quote(rest) : "");
}
