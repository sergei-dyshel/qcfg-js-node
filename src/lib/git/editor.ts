/**
 * @file Programmable "adhoc" editor for hijacking git editor invocations.
 *
 *   Provides a fake editor for driving `git rebase --interactive` (and similar commands)
 *   programmatically: a bash script suitable for `GIT_SEQUENCE_EDITOR` / `GIT_EDITOR` that forwards
 *   the edited file's path over TCP to a local server, which applies a queued edit operation to the
 *   file and replies with the exit status for the script.
 */

import { assert } from "@sergei-dyshel/typescript/error";
import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { readFile, writeFile } from "node:fs/promises";
import { createServer, type Server, type Socket } from "node:net";
import { TempDirectory, type TempDirectoryOptions } from "../tempDirectory";
import { Error as CommonError } from "./common";

const LOCALHOST = "127.0.0.1";

/**
 * Programmable "adhoc" editor for hijacking git editor invocations.
 *
 * A local TCP server paired with a bash script that, when invoked as an editor, sends the edited
 * file's path to the server and exits with the status the server replies. The server applies the
 * first queued edit operation (see {@link Editor.enqueueEdit}) to the file. Point
 * `GIT_SEQUENCE_EDITOR` (rebase todo list only) or `GIT_EDITOR` (all editor invocations, incl.
 * commit messages) to {@link Editor.script}.
 *
 * Limitation: file paths containing newlines are not supported (irrelevant for git-generated
 * paths).
 */
export class Editor implements AsyncDisposable {
  /** Bash script full path */
  readonly script: string;

  /** Errors captured while serving editor invocations */
  readonly errors: Editor.EditError[] = [];

  /**
   * Creates the editor: starts local TCP server and writes the editor bash script.
   */
  static async create(options?: TempDirectoryOptions) {
    const server = createServer();
    await new Promise<void>((resolve, reject) => {
      server.once("error", (err) => reject(Editor.Error.wrap(err, "Failed to listen on TCP port")));
      // port 0 means the OS assigns an arbitrary free port; the actual port is
      // read back from `server.address()` below
      server.listen(0 /* port */, LOCALHOST, resolve);
    });
    let tempDir: TempDirectory | undefined;
    try {
      const address = server.address();
      assert(address !== null && typeof address === "object", "TCP server has no address");
      tempDir = await TempDirectory.create(options);
      const script = tempDir.filePath("adhoc-editor.sh");
      await writeFile(script, editorScript(address.port), { mode: 0o755 });
      const editor = new Editor(script, server, tempDir);
      server.on("connection", (socket) => editor.onConnection(socket));
      return editor;
    } catch (err) {
      // an open server would keep the node process alive
      server.close();
      await tempDir?.dispose();
      throw Editor.Error.wrap(err, "Failed to create adhoc editor");
    }
  }

  /** Adds edit operations to the queue. */
  enqueueEdit(...operations: Editor.Operation[]) {
    this.queue.push(...operations);
  }

  /**
   * Closes TCP server and removes bash script.
   */
  async dispose() {
    await new Promise<void>((resolve, reject) => {
      this.server.close((err) =>
        err ? reject(Editor.Error.wrap(err, "Failed to close TCP server")) : resolve(),
      );
    });
    await this.tempDir.dispose();
  }

  async [Symbol.asyncDispose]() {
    await this.dispose();
  }

  private readonly queue: Editor.Operation[] = [];

  private constructor(
    script: string,
    private readonly server: Server,
    private readonly tempDir: TempDirectory,
  ) {
    this.script = script;
  }

  /**
   * Reads file path sent by the editor script and replies with exit status.
   */
  private onConnection(socket: Socket) {
    // decode chunks as UTF-8 so multi-byte characters split between chunks survive
    socket.setEncoding("utf8");
    let buffer = "";
    // set once the invocation's outcome is decided (file path received or error recorded),
    // making all further socket events no-ops
    let handled = false;
    const fail = (message: string, cause?: unknown) => {
      if (handled) return;
      handled = true;
      this.errors.push(new Editor.EditError(message, { cause }));
    };
    // without an `error` listener a socket error would crash the whole process
    socket.on("error", (err) => {
      fail("Editor connection error", err);
      socket.destroy();
    });
    socket.on("close", () => fail("Editor connection closed before sending file path"));
    socket.on("data", (data) => {
      buffer += data.toString();
      const newline = buffer.indexOf("\n");
      // the script sends the file path as a single line and nothing else, so
      // receiving data past the newline indicates a bug
      if (handled || (newline !== -1 && newline !== buffer.length - 1)) {
        handled = true;
        this.errors.push(
          new Editor.EditError("Received unexpected data after file path", { data: [buffer] }),
        );
        socket.destroy();
        return;
      }
      if (newline === -1) return;
      handled = true;
      void this.serveConnection(socket, buffer.slice(0, newline));
    });
  }

  /**
   * Serves single editor invocation on given file and replies with exit status.
   */
  private async serveConnection(socket: Socket, file: string) {
    let status: string;
    try {
      await this.serveEdit(file);
      status = "0";
    } catch (err) {
      this.errors.push(
        err instanceof Editor.EditError
          ? err
          : new Editor.EditError("Editor invocation failed", { cause: err }),
      );
      status = "1";
    }
    if (!socket.destroyed) socket.end(`${status}\n`);
  }

  /**
   * Applies first queued edit operation to given file.
   */
  private async serveEdit(file: string) {
    const operation = this.queue.shift();
    if (!operation) throw new Editor.EditError("Editor invoked but edit queue is empty");
    const text = await readFile(file, "utf8");
    let newText: string;
    try {
      newText = await operation(text);
    } catch (err) {
      throw new Editor.EditError("Edit operation failed", { cause: err, text });
    }
    try {
      await writeFile(file, newText);
    } catch (err) {
      throw new Editor.EditError("Failed to write edited file", { cause: err, text });
    }
  }
}

export namespace Editor {
  /** Edit operation applied to editor's file content. */
  export type Operation = (text: string) => Awaitable<string>;

  /** Errors related to adhoc editor */
  export class Error extends CommonError {
    protected static override namePrefix = "Git.Editor.";
  }

  /** Error captured while serving an adhoc editor invocation. */
  export class EditError extends Error {
    constructor(
      message: string,
      options?: {
        cause?: unknown;
        data?: unknown[];
        /** File text passed to the edit operation, if the file was read successfully */
        text?: string;
      },
    ) {
      super(message, { cause: options?.cause, data: options?.data });
      this.text = options?.text;
    }

    readonly text?: string;
  }
}

// PRIVATE

/** Bash script acting as editor: sends file path to TCP server, exits with received status. */
function editorScript(port: number) {
  return `#!/usr/bin/env bash
set -eu
[[ $# -eq 1 ]] || { echo "adhoc editor: expected exactly 1 argument, got $#" >&2; exit 1; }
# git may pass a repo-relative path; the server's CWD differs from git's, so absolutize
file="$(readlink -f "$1")"
exec 3<>"/dev/tcp/${LOCALHOST}/${port}"
printf '%s\\n' "$file" >&3
read -r rc <&3
exit "$rc"
`;
}
