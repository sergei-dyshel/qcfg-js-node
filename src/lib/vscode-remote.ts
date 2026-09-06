/**
 * @file Remote control protocol and client for `vscode-qcfg` extension instances.
 *
 *   Defines the tRPC router shape shared by the extension's remote server and its CLI client: the
 *   request/response types, the handler interface the server implements, a router factory that
 *   binds those handlers, and the client classes used to discover and talk to running instances
 *   over the local port range.
 */

import { str } from "@sergei-dyshel/typescript";
import { filterNonNull, max } from "@sergei-dyshel/typescript/array";
import { zod } from "@sergei-dyshel/typescript/zod";
import { resolve as resolvePath } from "node:path";
import { inspect, type InspectOptions } from "node:util";
import { InstanceLogger, LogLevel, ModuleLogger } from "./logging";
import { isSubPath } from "./path";
import { createTRPCClient, httpLink, initTRPC, loggerLink, type TRPCClient } from "./trpc";

/** Start of port range for connection. */
const START_PORT = 9999;

export interface IdentifyResult {
  workspaceFile?: string;
  // IMPROVE: rename to `title` — this is the vscode window title (getWindowTitle()), not just the
  // workspace name.
  workspaceName?: string;
  workspaceFolders?: string[];
  setDefaultTimestamp: number;
  /** Whether the instance's window is currently focused. Absent on older extension versions. */
  focused?: boolean;
}

/**
 * Server-side implementation of each remote procedure.
 *
 * The extension supplies an object implementing this interface to {@link createRemoteRouter}; the
 * methods are exactly the router's procedure callbacks, so all vscode-specific logic stays in the
 * extension while the protocol lives here.
 */
export interface RemoteHandler {
  identify(): Promise<IdentifyResult>;
  openFile(input: { path: string; line?: number; column?: number }): Promise<void>;
  openSsh(path: string): Promise<void>;
  executeCommand(name: string): Promise<unknown>;
  openFolder(path: string): Promise<void>;
  reloadWindow(): void;
  focus(): Promise<void>;
}

/** Ports scanned to discover running remote servers. */
export const PORT_RANGE = [...Array.from({ length: 10 }).keys()].map((i) => i + START_PORT);

/**
 * Build the remote-control tRPC router bound to the given handler.
 */
export function createRemoteRouter(handler: RemoteHandler) {
  const trpc = initTRPC.create();

  const middleware = trpc.middleware(async ({ path, input, next }) => {
    routerLogger.debug(str`Received remote request "${path}" with input: ${input}`);
    const result = await next();

    if (result.ok) {
      routerLogger.debug(str`Response "${path}": ${result.data}`);
    } else {
      routerLogger.debug(str`Request "${path}" failed: ${result.error.cause}`);
    }
    return result;
  });

  const procedure = trpc.procedure.use(middleware);

  return trpc.router({
    identify: procedure.query(() => handler.identify()),

    openFile: procedure
      .input(
        zod.object({
          path: zod.string(),
          line: zod.number().optional(),
          column: zod.number().optional(),
        }),
      )
      .mutation(({ input }) => handler.openFile(input)),

    openSsh: procedure.input(zod.string()).mutation(({ input: path }) => handler.openSsh(path)),

    executeCommand: procedure
      .input(zod.string())
      .mutation(({ input: name }) => handler.executeCommand(name)),

    openFolder: procedure
      .input(zod.string())
      .mutation(({ input: path }) => handler.openFolder(path)),

    reloadWindow: procedure.mutation(() => handler.reloadWindow()),

    focus: procedure.mutation(() => handler.focus()),
  });
}

/** Router type shared by the remote server and its clients. */
export type RemoteRouter = ReturnType<typeof createRemoteRouter>;

/**
 * Base client holding a tRPC connection to a remote server on a given port.
 */
export class RemoteClient {
  readonly trpc: TRPCClient<RemoteRouter>;
  protected logger: InstanceLogger;

  protected constructor(
    readonly port: number,
    ignoreErrors = false,
  ) {
    this.logger = new InstanceLogger("port=" + port.toString(), {
      parent: logger,
    });
    this.trpc = createTRPCClient<RemoteRouter>({
      links: [
        loggerLink({
          logger: (opts) => {
            if (opts.direction === "up") {
              logger.trace(str`Sending request "${opts.path}" with input: ${opts.input}`);
            } else {
              if (opts.result instanceof Error) {
                logger.log(
                  ignoreErrors && opts.result.message === "fetch failed"
                    ? LogLevel.TRACE
                    : LogLevel.ERROR,
                  `request failed "${opts.path}" with error: ${opts.result.message}`,
                );
              } else {
                logger.debug(str`received response for "${opts.path}": ${opts.result.result.data}`);
              }
            }
          },
        }),
        httpLink({
          url: `http://localhost:${port}`,
        }),
      ],
    });
  }
}

/**
 * Remote client that has queried its server and cached the identify result.
 */
export class IdentifiedClient extends RemoteClient {
  info!: IdentifyResult;

  override toString() {
    return `RemoteClient(port=${this.port})`;
  }

  [inspect.custom](_depth: unknown, options: InspectOptions) {
    return inspect({ port: this.port, ...this.info }, options);
  }

  static async connect(port: number, ignoreErrors = false): Promise<IdentifiedClient> {
    const client = new IdentifiedClient(port, ignoreErrors);
    client.info = await client.trpc.identify.query();
    if (client.info.workspaceName) client.logger.instance = client.info.workspaceName;
    return client;
  }
}

/**
 * Collection of clients for currently alive servers
 */
export class MultiClient {
  private constructor(public clients: IdentifiedClient[]) {
    logger.info(`Connected clients: ${inspect(clients, { breakLength: 1024 })}`);
  }

  /** Safe version of {@link MultiClient.findByPath} */
  findByPathSafe(path: string): IdentifiedClient | undefined {
    return this.findClientAndFolderByPath(path)?.client;
  }

  /**
   * Find the client and the specific workspace folder that is a parent of the given path.
   */
  findClientAndFolderByPath(
    path: string,
  ): { client: IdentifiedClient; folder: string } | undefined {
    const absPath = resolvePath(process.cwd(), path);
    for (const client of this.clients)
      for (const folder of client.info.workspaceFolders ?? [])
        if (isSubPath(folder, absPath)) return { client, folder };
    return undefined;
  }

  /**
   * Find client which has workspace folder that is parent of given path
   */
  findByPath(path: string, fallback?: boolean): IdentifiedClient {
    const client = this.findByPathSafe(path);
    if (!client) {
      if (fallback) return this.getFallback();
      throw new Error(`Could not find server with workspace folder that is parent of: ${path}`);
    }
    return client;
  }

  /**
   * Get default client if exists
   */
  getDefault(): IdentifiedClient | undefined {
    const client = max(
      this.clients,
      (x, y) => x.info.setDefaultTimestamp - y.info.setDefaultTimestamp,
    );
    if (!client) return undefined;
    if (client.info.setDefaultTimestamp === 0) return undefined;
    return client;
  }

  /**
   * Get default client or any client, otherwise throw
   */
  getFallback(): IdentifiedClient {
    const client = this.getDefault();
    if (client) return client;
    // TODO: choose latest activated
    if (this.clients.length > 0) return this.clients[0];
    throw new Error("No servers running");
  }

  /**
   * Try connecting to all ports and return set of working clients
   */
  static async connect(): Promise<MultiClient> {
    const requests = PORT_RANGE.map(async (port) => {
      try {
        return await IdentifiedClient.connect(port, true /* ignoreErrors */);
      } catch {
        return undefined;
      }
    });

    const resolved = await Promise.all(requests);
    return new MultiClient(filterNonNull(resolved));
  }
}

// PRIVATE

const logger = new ModuleLogger({ name: "RemoteClient" });

const routerLogger = new ModuleLogger({ name: "RemoteServer" });
