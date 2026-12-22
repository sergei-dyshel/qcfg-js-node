/**
 * @file CLI to control running `vscode-qcfg` extension instances.
 */

import { mapAsync } from "@sergei-dyshel/typescript/array";
import { check } from "@sergei-dyshel/typescript/error";
import { parseNumber } from "@sergei-dyshel/typescript/string";
import type { ElementType } from "@sergei-dyshel/typescript/types";
import { existsSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { RootLogger } from "../lib/logging";
import { optique as opt } from "../lib/optique-ns";
import { isSubPath, split } from "../lib/path";
import { IdentifiedClient, MultiClient, type FileLocation } from "../lib/vscode-remote";

const globalOptions = opt.merge(opt.verbose());

const logger = RootLogger.get();

const allOption = opt.object({
  type: opt.constant("all"),
  all: opt.flag("-a", "--all", {
    description: opt.message`Run on all servers`,
  }),
});

const portOption = opt.object({
  type: opt.constant("port"),
  port: opt.option("-P", "--port", opt.port(), {
    description: opt.message`Connect to server on specific port`,
  }),
});

const pathOption = opt.object({
  type: opt.constant("path"),
  path: opt.option("-p", "--path", opt.string({ metavar: "PATH" }), {
    description: opt.message`Choose server with workspace folder matching provided path`,
  }),
});

const noInstanceOption = opt.object({
  type: opt.constant(undefined),
});

const specificOrAllInstance = opt.merge(
  opt.or(allOption, portOption, pathOption, noInstanceOption),
  opt.object({ fallback: opt.constant(false) }),
);

const specificInstanceWithFallback = opt.merge(
  opt.or(portOption, pathOption, noInstanceOption),
  opt.object({
    fallback: opt.option("-f", "--fallback", {
      description: opt.message`Fallback to default or any instance`,
    }),
  }),
);

const identifyCommand = opt.command(
  "identify",
  opt.object({
    action: opt.constant("identify"),
    instance: specificOrAllInstance,
  }),
  {
    brief: opt.message`Identify servers`,
    description: opt.message`Query all servers and return basic information on each one`,
  },
);

const reloadCommand = opt.command(
  "reload",
  opt.object({
    action: opt.constant("reload"),
    instance: specificOrAllInstance,
  }),
  {
    brief: opt.message`Reload window`,
    description: opt.message`Runs workbench.action.reloadWindow command with delay of 1 second`,
  },
);

const focusCommand = opt.command(
  "focus",
  opt.object({
    action: opt.constant("focus"),
    instance: specificOrAllInstance,
  }),
  {
    brief: opt.message`Focus window`,
    description: opt.message`Bring the window to the foreground`,
  },
);

const commandCommand = opt.command(
  "command",
  opt.object({
    action: opt.constant("command"),
    instance: specificOrAllInstance,
    name: opt.argument(opt.string({ metavar: "COMMAND_ID" }), {
      description: opt.message`Command name`,
    }),
  }),
  {
    brief: opt.message`Run arbitrary vscode command`,
    description: opt.message`Excecute command by ID`,
  },
);

const openFileCommand = opt.command(
  "open",
  opt.object({
    action: opt.constant("openFile"),
    instance: specificInstanceWithFallback,
    dirs: opt.multiple(
      opt.option("-d", "--dir", "--directory", opt.path({ metavar: "DIR", type: "directory" }), {
        description: opt.dedentMessage`
          Directory to look a relative file path up in, before the current directory.
          May be given several times, to look in each directory in the order given.
          The first directory that has the file is taken.`,
      }),
    ),
    file: opt.argument(fileLocation(), {
      description: opt.dedentMessage`
        File path, absolute or relative to a directory given with ${"--dir"}
        or to the current directory.
        A path that does not exist is looked up as ${"FOLDER/PATH"},
        a path inside a workspace folder whose directory is named FOLDER.
        Append a location to put the cursor on, ${"FILE_NAME:LINE[:COL]"} or ${"FILE_NAME#LLINE"},
        or a range of lines to select, ${"FILE_NAME:START-END"},
        ${"FILE_NAME#START-END"} or ${"FILE_NAME#LSTART-LEND"}.`,
    }),
  }),
  {
    brief: opt.message`Open file`,
    description: opt.message`Open file in given instance`,
  },
);

const openFolderCommand = opt.command(
  "open-folder",
  opt.object({
    action: opt.constant("openFolder"),
    instance: specificInstanceWithFallback,
    folder: opt.argument(opt.string({ metavar: "PATH" }), {
      description: opt.message`Folder of workspace path`,
    }),
  }),
  {
    brief: opt.message`Open folder or workspace`,
    description: opt.message`Open folder or workspace`,
  },
);

const openSshCommand = opt.command(
  "open-ssh",
  opt.object({
    action: opt.constant("openSsh"),
    instance: specificInstanceWithFallback,
    file: opt.argument(opt.string({ metavar: "FILE_NAME" }), {
      description: opt.message`File path in format HOST:PATH`,
    }),
  }),
  {
    brief: opt.message`Open file via SSH`,
    description: opt.message`Open file via SSH in given instance`,
  },
);

const allCommands = [
  identifyCommand,
  reloadCommand,
  focusCommand,
  commandCommand,
  openFileCommand,
  openFolderCommand,
  openSshCommand,
] as const;

const cliParser = opt.merge(globalOptions, opt.or(...allCommands));

/**
 * Build a value parser for a file path with an optional location.
 *
 * The location is a cursor position, `FILE:LINE[:COL]` or `FILE#LLINE`, or a range of lines, in the
 * forms `FILE:START-END`, `FILE#START-END` and `FILE#LSTART-LEND`. The `L` of a `#` form may be
 * left out. The path may contain any character, including spaces: the shortest path for which the
 * rest is a valid location is taken.
 */
function fileLocation(): opt.ValueParser<"sync", FileLocation> {
  return {
    mode: "sync",
    metavar: "FILE_NAME",
    placeholder: { path: "" },
    parse(input) {
      // Each form has its own regex, and the forms of a range, or of a position, put their groups
      // in the same order. The path group is lazy, so the shortest path for which the rest is a
      // location is taken.
      const rangeMatch = /^(.+?):(\d+)-(\d+)$/.exec(input) ?? /^(.+?)#L?(\d+)-L?(\d+)$/.exec(input);
      if (rangeMatch) {
        const path = rangeMatch[1];
        const startLine = parseNumber(rangeMatch[2]);
        const endLine = parseNumber(rangeMatch[3]);
        if (startLine === 0 || endLine === 0)
          return {
            success: false,
            error: opt.message`Expected line numbers to start from 1, but got ${input}.`,
          };
        if (endLine < startLine)
          return {
            success: false,
            error: opt.message`Expected END to be no less than START, but got ${input}.`,
          };
        return { success: true, value: { path, startLine, endLine } };
      }
      const positionMatch = /^(.+?):(\d+)(?::(\d+))?$/.exec(input) ?? /^(.+?)#L?(\d+)$/.exec(input);
      if (positionMatch) {
        const path = positionMatch[1];
        const line = parseNumber(positionMatch[2]);
        // the column group is optional, and the `#` form has none
        const column = parseNumber(positionMatch.at(3));
        if (line === 0 || column === 0)
          return {
            success: false,
            error: opt.message`Expected line and column numbers to start from 1, but got ${input}.`,
          };
        return { success: true, value: { path, line, column } };
      }
      return { success: true, value: { path: input } };
    },
    format: (value) =>
      "startLine" in value
        ? `${value.path}:${value.startLine}-${value.endLine}`
        : "line" in value
          ? `${value.path}:${value.line}` + (value.column === undefined ? "" : `:${value.column}`)
          : value.path,
  };
}

class CliApp {
  constructor(readonly args: opt.InferValue<typeof cliParser>) {}

  async getClient(
    instance: opt.InferValue<typeof specificOrAllInstance>,
    file?: undefined,
  ): Promise<IdentifiedClient | MultiClient>;
  async getClient(
    instance: opt.InferValue<typeof specificInstanceWithFallback>,
    file?: string,
  ): Promise<IdentifiedClient>;
  // eslint-disable-next-line class-methods-use-this -- kept next to the methods that call it
  async getClient(
    instance: opt.InferValue<ElementType<typeof allCommands>>["instance"],
    file = ".",
  ): Promise<IdentifiedClient | MultiClient> {
    if (instance.type === "port") {
      return await IdentifiedClient.connect(instance.port);
    }
    const multiClient = await MultiClient.connect();
    switch (instance.type) {
      case "all":
        return multiClient;
      case "path":
        return multiClient.findByPath(instance.path, instance.fallback);
      case undefined:
        return multiClient.findByPath(file, instance.fallback);
    }
  }

  setup() {
    opt.configureLogging(this.args);
  }

  async run() {
    switch (this.args.action) {
      case "identify":
        return this.identify(this.args);
      case "reload":
        return this.reload(this.args);
      case "focus":
        return this.focus(this.args);
      case "command":
        return this.command(this.args);
      case "openFile":
        return this.openFile(this.args);
      case "openFolder":
        return this.openFolder(this.args);
      case "openSsh":
        return this.openSsh(this.args);
    }
  }

  // eslint-disable-next-line class-methods-use-this -- kept next to the methods that call it
  async clientRun<T>(
    client: IdentifiedClient | MultiClient,
    fn: (_: IdentifiedClient) => Promise<T>,
  ): Promise<T[] | T> {
    if (client instanceof MultiClient) {
      return mapAsync(client.clients, fn);
    }
    return fn(client);
  }

  async identify(args: opt.InferValue<typeof identifyCommand>) {
    const client = await this.getClient(args.instance);
    console.log(await this.clientRun(client, (client) => client.trpc.identify.query()));
  }

  async reload(args: opt.InferValue<typeof reloadCommand>) {
    const client = await this.getClient(args.instance);
    await this.clientRun(client, (client) => client.trpc.reloadWindow.mutate());
  }

  async focus(args: opt.InferValue<typeof focusCommand>) {
    const client = await this.getClient(args.instance);
    await this.clientRun(client, (client) => client.trpc.focus.mutate());
  }

  async command(args: opt.InferValue<typeof commandCommand>) {
    const client = await this.getClient(args.instance);
    await this.clientRun(client, (client) => client.trpc.executeCommand.mutate(args.name));
  }

  /**
   * Run the `open` command: open the file found in a directory or in a workspace folder.
   */
  async openFile(args: opt.InferValue<typeof openFileCommand>) {
    const dirs = [...args.dirs, process.cwd()];
    const existingPath = dirs
      .map((dir) => resolvePath(dir, args.file.path))
      .find((path) => existsSync(path));
    if (existingPath !== undefined) {
      const client = await this.getClient(args.instance, existingPath);
      return client.trpc.openFile.mutate({ ...args.file, path: existingPath });
    }
    const parts = split(args.file.path, 1 /* maxSplit */);
    const [folderName, filePath] = parts;
    // a path starting with `.` or `..` is relative to a directory, not a workspace folder
    check(
      parts.length === 2 && !["", ".", ".."].includes(folderName) && filePath !== "",
      `File "${args.file.path}" does not exist ` +
        "and is not a path inside a workspace folder of the form FOLDER/PATH",
    );
    // XXX: a `..` after the folder name (`a/../b/c.ts`) opens a file outside the workspace folder
    const { client, path } = await this.findWorkspaceFolderFile(
      args.instance,
      folderName,
      filePath,
      dirs,
    );
    return client.trpc.openFile.mutate({ ...args.file, path });
  }

  /**
   * Find the instance and the file for a file path inside the workspace folder with the given name.
   *
   * Look in the instance given by the options, or in every instance when none is. When several
   * instances have the file, take the one with a workspace folder that contains one of the given
   * directories.
   */
  async findWorkspaceFolderFile(
    instance: opt.InferValue<typeof specificInstanceWithFallback>,
    folderName: string,
    filePath: string,
    dirs: readonly string[],
  ): Promise<{ client: IdentifiedClient; path: string }> {
    const clients =
      instance.type === undefined
        ? (await MultiClient.connect()).clients
        : [await this.getClient(instance)];
    const found = clients.flatMap((client) => {
      const resolved = client.resolveWorkspaceFolderPath(folderName, filePath);
      return resolved === undefined ? [] : { client, path: resolved };
    });
    check(found.length > 0, `No workspace folder "${folderName}" has file "${filePath}"`);
    if (found.length === 1) return found[0];
    const inDirs = found.filter(({ client }) =>
      client.info.workspaceFolders?.some((folder) => dirs.some((dir) => isSubPath(folder, dir))),
    );
    check(
      inDirs.length === 1,
      `File "${filePath}" is in workspace folders "${folderName}" of several instances, ` +
        "choose one with --port or --path",
    );
    return inDirs[0];
  }

  async openFolder(args: opt.InferValue<typeof openFolderCommand>) {
    const client = await this.getClient(args.instance);
    return client.trpc.openFolder.mutate(args.folder);
  }

  async openSsh(args: opt.InferValue<typeof openSshCommand>) {
    const client = await this.getClient(args.instance);
    return client.trpc.openSsh.mutate(args.file);
  }
}

async function main() {
  const config = opt.runProgram(cliParser, {
    brief: opt.message`Control running vscode-qcfg extension instances`,
  });

  const cli = new CliApp(config);
  cli.setup();

  logger.debug("CLI options", config);
  logger.debug("CWD", process.cwd());

  try {
    await cli.run();
  } catch (err) {
    opt.handleError(err, config);
  }
}

await main();
