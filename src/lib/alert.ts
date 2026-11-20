/**
 * @file One-way notifications that reach the user on the Mac from any host.
 *
 *   On a Mac, posts a permanent OS notification through `alerter`, or sends a Pushover message
 *   instead when the user has been idle for longer than the configured threshold. On any other
 *   host, forwards the notification over SSH to the `alert` CLI on the configured Mac, falling back
 *   to Pushover when SSH fails. Nothing waits for the user to react.
 */

import { check, LoggableError } from "@sergei-dyshel/typescript/error";
import { zod } from "@sergei-dyshel/typescript/zod";
import { abortSignalContext } from "./abort-signal";
import { Cmd } from "./cmdline-builder-ns";
import { getConfig, property, section } from "./config";
import { LogLevel, ModuleLogger } from "./logging";
import { MacOS } from "./macos-ns";
import { Pushover } from "./pushover-ns";
import { Ssh } from "./ssh-ns";
import { StdioContext } from "./stdio";

/** Seconds SSH waits for the connection to the Mac before giving up. */
const SSH_CONNECT_TIMEOUT_SEC = 10;

/** Options for {@link send}. */
export interface SendOptions {
  /** Notification title. */
  title?: string;

  /** Whether to show the notification on this host, which must be a Mac, instead of forwarding it. */
  local?: boolean;

  /** Host to forward the notification to over SSH, on any platform. Overrides `alert.sshHost`. */
  sshHost?: string;

  /** File to source on the SSH host before running `alert`. Overrides `alert.sshSource`. */
  sshSource?: string;

  /** Verbosity level passed on to the forwarded `alert` run. */
  verbose?: number;
}

export const configSpec = section({
  alert: section({
    sshHost: property({
      schema: zod.string().min(1),
      description:
        "SSH name of the Mac that shows notifications sent from other hosts. " +
        "Also the reverse SSH tunnel host agent-hook forwards its notifications to.",
    }),
    sshSource: property({
      schema: zod.string().min(1),
      description:
        "File to source on the SSH host before running the forwarded command " +
        "(e.g. to put alert on the PATH).",
    }),
    idleThreshold: property({
      schema: zod.number().nonnegative(),
      description:
        "Minutes of keyboard and mouse inactivity on the Mac after which a notification is sent " +
        "through Pushover instead of being shown on screen. " +
        "When unset, the idle time is never checked.",
    }),
  }),
});

/**
 * Send a notification to the user, by whichever channel reaches them.
 */
export async function send(message: string, options?: SendOptions): Promise<void> {
  if (options?.sshHost) {
    await forward(options.sshHost, message, options);
    return;
  }
  if (process.platform === "darwin" || options?.local) {
    await sendLocal(message, options);
    return;
  }
  const host = config.sshHost;
  if (!host) {
    await fallback(message, options, "alert.sshHost is not configured");
    return;
  }
  await forward(host, message, options);
}

/** Error thrown when the notification can not be forwarded and Pushover is not configured. */
export class Error extends LoggableError {
  protected static override namePrefix = "Alert.";
}

// PRIVATE

const logger = new ModuleLogger({ name: "alert" });

const config = getConfig(configSpec).alert;

/**
 * Options of the forwarded `alert` command.
 *
 * NOTE: keep this schema in step with the CLI parser in `src/cmd/alert.ts`, which parses the
 * forwarded command line.
 */
const forwardSchema = Cmd.schema({
  title: Cmd.string(),
  verbose: Cmd.count(),
});

/**
 * Show the notification on this Mac, or send it through Pushover when the user is idle.
 */
async function sendLocal(message: string, options?: SendOptions) {
  check(process.platform === "darwin", "OS notifications can only be shown on macOS");

  const threshold = config.idleThreshold;
  if (threshold !== undefined) {
    let idle: number | undefined;
    try {
      idle = await MacOS.idleTime();
    } catch (err) {
      // a cancelled probe must not end in a posted notification
      abortSignalContext.get()?.throwIfAborted();
      logger.warn(`Could not read the idle time, assuming the user is not idle: ${String(err)}`);
    }
    if (idle !== undefined) {
      const exceeded = idle > threshold;
      logger.log(
        exceeded ? LogLevel.INFO : LogLevel.DEBUG,
        `User is idle for ${Math.round(idle)} minutes (threshold ${threshold})`,
      );
      if (exceeded) {
        if (Pushover.configured()) {
          await sendPushover(message, options);
          return;
        }
        logger.warn("Pushover is not configured, showing the OS notification instead");
      }
    }
  } else {
    logger.debug("No idle threshold configured");
  }

  logger.info("Showing OS notification");
  await MacOS.Alerter.oneWayMessage(message, { title: options?.title });
}

/**
 * Forward the notification to the `alert` CLI on the given host over SSH.
 */
async function forward(host: string, message: string, options?: SendOptions) {
  const command = ["alert", "--local", ...Cmd.build(forwardSchema, options), "--", message];
  logger.info(`Forwarding notification to ${host}`);
  try {
    // the remote run's output is prefixed to tell it from the local logs
    await StdioContext.runWithPrefix("{remote} ", () =>
      Ssh.runCommand(host, command, {
        source: options?.sshSource ?? config.sshSource,
        config: { BatchMode: true, ConnectTimeout: SSH_CONNECT_TIMEOUT_SEC },
        run: { stdin: "ignore", check: true },
        log: { shouldLog: true, logLevel: LogLevel.DEBUG },
      }),
    );
  } catch (err) {
    // a cancelled run is not a failed one, so it gets no fallback
    abortSignalContext.get()?.throwIfAborted();
    await fallback(message + " (SSH failed)", options, `SSH to ${host} failed: ${String(err)}`);
  }
}

/**
 * Send the notification through Pushover when the Mac can not be reached, or fail with the reason.
 */
async function fallback(message: string, options: SendOptions | undefined, reason: string) {
  if (!Pushover.configured()) throw new Error(`${reason}, and Pushover is not configured`);
  logger.warn(`${reason}, falling back to Pushover`);
  await sendPushover(message, options);
}

async function sendPushover(message: string, options?: SendOptions) {
  logger.info("Sending Pushover notification");
  await Pushover.sendMessage(message, { title: options?.title });
}
