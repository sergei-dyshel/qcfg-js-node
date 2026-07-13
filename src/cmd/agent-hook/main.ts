/**
 * @file AI agent hook notification command.
 *
 *   Auto-detects agent type (Claude Code or Codex) and event from input, shows an OS notification
 *   that the user can click to focus the window.
 */

import { assertNotNull, LoggableError } from "@sergei-dyshel/typescript/error";
import { sortObjectKeys } from "@sergei-dyshel/typescript/object";
import { parseNumber } from "@sergei-dyshel/typescript/string";
import { spawn } from "node:child_process";
import { basename } from "node:path";
import { text } from "node:stream/consumers";
import { AsyncContext, Cmd, Pushover, shlex, Ssh } from "../../lib";
import { initCliConfig } from "../../lib/cli";
import { getConfig } from "../../lib/config";
import {
  FileLogHandler,
  LogFormat,
  LogHandler,
  LogLevel,
  LogLevels,
  registerLogHandlers,
  RootLogger,
} from "../../lib/logging";
import * as Alerter from "../../lib/macos/alerter";
import { AltTab } from "../../lib/macos/alt-tab";
import { optique as opt } from "../../lib/optique-ns";
import { untildify } from "../../lib/path";
import { prefixStd } from "../../lib/stream";
import { agentHookConfigSpec, agentHookNotificationGroup, VSCODE_WINDOW_ID_ENV } from "./common";

const AGENT_NAMES = ["claude", "codex"] as const;
type AgentType = (typeof AGENT_NAMES)[number];

const cli = opt.merge(
  opt.verbose,
  opt.object({
    windowId: opt.optional(
      opt.option("--window-id", opt.integer({ min: 1 }), {
        description: opt.message`ID of the window to notify about and focus on click. If omitted, try ${VSCODE_WINDOW_ID_ENV} env variable.`,
      }),
    ),

    message: opt.optional(
      opt.option("--message", opt.string(), {
        description: opt.message`Notification message body. If omitted, an auto-generated label based on the agent type and hook event is used. Required when --remote is set.`,
      }),
    ),
    hookName: opt.optional(
      opt.option("--hook-name", opt.string(), {
        description: opt.message`Name of the agent hook event (e.g. Claude hook event name like "PreToolUse"). When omitted, parsed from hook JSON input on stdin.`,
      }),
    ),
    agent: opt.optional(
      opt.option("--agent", opt.choice(AGENT_NAMES), {
        description: opt.message`Which agent produced the hook. Overrides auto-detection based on env vars (CLAUDECODE, CODEX_HOME).`,
      }),
    ),
    async: opt.optional(
      opt.or(
        opt.flag("--async", {
          description: opt.message`Show notification asynchronously (needed for some agents not supporting async hooks)`,
        }),
      ),
    ),
    logFile: opt.optional(
      opt.option("--log-file", opt.path(), {
        description: opt.message`Path to log file. Use '-' to force logging to stderr. If omitted, logs to stderr when stderr is a TTY, otherwise to configured file..`,
      }),
    ),
    sshCommand: opt.optional(
      opt.option("--ssh-command", opt.string(), {
        description: opt.message`Command to run on the reverse SSH host. Overrides configuration. By default use current binary name.`,
      }),
    ),
    remote: opt.optional(
      opt.flag("--remote", {
        description: opt.message`Mark this invocation as the forwarded run on the reverse SSH host.`,
      }),
    ),
    forceFallback: opt.optional(
      opt.flag("--force-fallback", {
        description: opt.message`Skip the SSH reverse-tunnel notification and send a Pushover notification immediately.`,
      }),
    ),
    cwd: opt.optional(
      opt.option("--cwd", opt.string(), {
        description: opt.message`Working directory used to derive the notification title (basename) when no target window is available.`,
      }),
    ),
  }),
);

type Options = opt.InferValue<typeof cli>;

const logger = RootLogger.get();

const config = getConfig(agentHookConfigSpec).agentHook;

const prog: opt.Program<"sync", Options> = {
  parser: cli,
  metadata: {
    name: basename(process.argv[1]),
    version: "1.0.0",
    brief: opt.message`Notify when an agent hook fires in an inactive window`,
  },
};

async function main() {
  const options = opt.run(prog, {
    help: "both",
    version: prog.metadata.version,
    colors: false,
    aboveError: "usage",
  });

  try {
    await mainImpl(options);
  } catch (err) {
    // logging falls back to a default handler on first message if none was configured
    logger.logError(err);
    process.exitCode = 1;
  }
}

type HookEventName =
  | "PreToolUse"
  | "PostToolUse"
  | "UserPromptSubmit"
  | "SessionStart"
  | "SessionEnd"
  | "Stop"
  | "SubagentStop"
  | "PreCompact"
  // Codex-only events
  | "PermissionRequest"
  | "PostCompact"
  | "SubagentStart";

interface HookInput {
  session_id: string;
  transcript_path: string | null;
  cwd: string;
  permission_mode?: string;
  hook_event_name: HookEventName;
  model: string;
  /** Codex-specific */
  turn_id?: string;
}

interface HookSpecificOutput {
  hookEventName: string;
  additionalContext?: string;
}

// Legacy notification-unused subset; kept for future decision-response support.
// This is NOT a full Codex hook-output schema.
// TODO: unused for now
export interface HookOutput {
  hookSpecificOutput?: HookSpecificOutput;
  continue?: boolean;
  stopReason?: string;
  suppressOutput?: boolean;
  systemMessage?: string;
}

async function mainImpl(options: Options) {
  await initCliConfig();
  const loggingToStderr = await configureLogging(options);

  logger.debug("Started with command line", process.argv.slice(2));
  logger.debug("Parsed options", JSON.stringify(options, undefined, 2));
  logger.trace("Environment variables", sortObjectKeys(process.env));

  if (options.async) {
    logger.debug("Spawning async child");
    const child = spawn(
      process.argv[0],
      process.argv.slice(1).filter((a) => a !== "--async"),
      {
        detached: true,
        stdio: ["inherit", "ignore", "ignore"],
        // stdio: "inherit",
      },
    );
    child.unref();
    // process.exit(0);
    return;
  }

  const rawStdin = options.remote || process.stdin.isTTY ? "" : await text(process.stdin);
  const input = parseHookInput(rawStdin);

  const hookName = getHookName(options, input);
  if (hookName) logger.info(`Hook name: ${hookName}`);

  const agent = detectAgent(options, input);
  if (agent) {
    logger.info(`Agent: ${agent}`);
  } else if (!options.remote) {
    logger.error("Could not detect agent type and no --agent flag was given");
    process.exitCode = 1;
    return;
  }

  const message = getMessage(options, hookName, agent);
  logger.info(`Message: ${message}`);

  const windowId = options.windowId ?? parseNumber(process.env[VSCODE_WINDOW_ID_ENV]);
  if (windowId) {
    logger.info(`Target window ID ${windowId}`);
  } else {
    logger.warn("No target window ID");
  }

  if (!options.remote && isSSH()) {
    logger.info("Detected SSH connection");
    if (options.forceFallback) {
      await sendPushover(message, options);
    } else {
      const sshHost = config.sshHost;
      assertNotNull(sshHost, "SSH reverse tunnel host is not configured");
      const agentSshCommand =
        agent === "claude"
          ? config.claude.sshCommand
          : agent === "codex"
            ? config.codex.sshCommand
            : undefined;
      const command = options.sshCommand
        ? shlex.split(options.sshCommand)
        : (agentSshCommand ?? config.sshCommand ?? [basename(process.argv[1])]);
      command.push(
        ...Cmd.build(cmdSchema, {
          windowId,
          remote: true,
          message,
          hookName,
          agent,
          logFile: loggingToStderr ? "-" : undefined,
          verbose: options.verbose,
          cwd: process.cwd(),
        }),
      );
      const result = await AsyncContext.run(prefixStd("{remote} "), () =>
        Ssh.runCommand(sshHost, command, {
          log: { shouldLog: true, logLevel: LogLevel.DEBUG },
          source: config.sshSource,
        }),
      );
      if (result.exitCode !== 0) {
        logger.error(`Remote command failed with exit code ${result.exitCode}`);
        await sendPushover(message + " (SSH failed)", options);
      } else {
        logger.info("Remote command finished");
      }
    }
    return;
  }

  if (options.remote) {
    logger.info("Invoked remotely");
  }

  if (hookName === "SessionStart") {
    // codex doesn't support window ID detection currently
    if (agent === "claude" && process.env["VSCODE_PID"] && !windowId) {
      process.kill(process.ppid, "SIGTERM");
      await Alerter.simpleMessage(`${message} - no window ID, killing agent`);
    }
    return;
  }

  const windows = await AltTab.listWindows();
  logger.trace("Listed windows", windows);

  let title: string;

  if (windowId) {
    const targetWindow = windows.find((window) => window.id === windowId);
    if (targetWindow === undefined) {
      logger.error("Could not find target window", windows);
      title = fallbackTitle(options);
    } else {
      logger.debug("Resolved target window", targetWindow);

      const activeWindowId = await AltTab.getActiveWindowId();
      logger.info(`Resolved active window with ID ${activeWindowId}`);
      if (activeWindowId === windowId) {
        logger.info("Target window is already active, skipping notification");
        return;
      }

      title = targetWindow.title;
      logger.info(`Window title: ${title}`);
    }
  } else {
    title = fallbackTitle(options);
    logger.info(`Using cwd as window title: ${title}"`);
  }
  const clicked = await Alerter.simpleMessage(message, {
    title,
    group: windowId ? agentHookNotificationGroup(windowId) : undefined,
  });
  logger.debug("User clicked on notification");

  if (clicked && windowId) {
    logger.info("Focusing target window");
    await AltTab.focusWindow(windowId);
  }
}

async function configureLogging(options: Options) {
  let logFile =
    options.logFile === "-"
      ? undefined
      : (options.logFile ?? (process.stderr.isTTY ? undefined : config.logFile));
  if (logFile) {
    logFile = untildify(logFile);
  }
  const defaultLogLevel = config.logLevel ? LogLevels.fromString(config.logLevel) : undefined;
  registerLogHandlers(
    logFile
      ? await FileLogHandler.create(logFile, {
          level: LogLevels.addVerbosity(defaultLogLevel ?? LogLevel.DEBUG, options.verbose),
          formatter: {
            template: [LogFormat.date, LogFormat.level, LogFormat.message],
          },
          inspectOptions: { compact: false },
        })
      : new LogHandler({
          level: LogLevels.addVerbosity(defaultLogLevel ?? LogLevel.INFO, options.verbose),
          formatter: {
            template: [LogFormat.level, LogFormat.message],
          },
        }),
  );
  // add separator when appending to log file
  if (logFile) logger.warn("================================================");
  else logger.warn("Logging to stderr");
  return !logFile;
}

async function sendPushover(message: string, options: Options) {
  if (Pushover.configured()) {
    logger.info("Falling back to Pushover");
    await Pushover.sendMessage(message, { title: fallbackTitle(options) });
  } else {
    logger.warn("Pushover is not configured");
  }
}

function fallbackTitle(options: Options) {
  if (options.remote) {
    assertNotNull(options.cwd, "cwd is required when running remotely");
  }
  const cwd = options.cwd ?? process.cwd();
  return basename(cwd);
}

function parseHookInput(rawInput: string): HookInput | undefined {
  const input = rawInput.trim();
  if (!input) {
    logger.debug("Hook input is empty");
    return undefined;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const parsedInput = JSON.parse(input);
    logger.debug("Hook input", parsedInput);
    return parsedInput as HookInput;
  } catch (err) {
    throw new LoggableError("Could not parse hook input as JSON", { cause: err, data: [input] });
  }
}

function getHookName(options: Options, input: HookInput | undefined): string | undefined {
  if (options.hookName) return options.hookName;
  if (options.remote) return undefined;
  return input?.hook_event_name;
}

function getMessage(options: Options, hookName: string | undefined, agent: AgentType | undefined) {
  if (options.remote) {
    assertNotNull(options.message, "message is required when running remotely");
  }

  if (options.message) return options.message;

  if (hookName) {
    if (agent === "claude") return `Claude code: ${hookName}`;
    if (agent === "codex") return `Codex: ${hookName}`;
  }

  return `Agent event`;
}

const cmdSchema = Cmd.schema({
  windowId: Cmd.number(),
  message: Cmd.string(),
  hookName: Cmd.string(),
  agent: Cmd.string(),
  remote: Cmd.boolean(),
  logFile: Cmd.string(),
  verbose: Cmd.count(),
  cwd: Cmd.string(),
});

/** Whether this process is running inside an SSH session. */
function isSSH() {
  return process.env["SSH_CONNECTION"] !== undefined;
}

/**
 * Detect which agent (if any) is running this hook.
 */
function detectAgent(options: Options, input?: HookInput): AgentType | undefined {
  if (options.agent) return options.agent;
  if (process.env["CLAUDECODE"]) return "claude";
  /** Codex doesn't set specific env vars, so we resort to unofficial heuristics */
  if (input?.turn_id || input?.model.startsWith("openai.")) return "codex";
  return undefined;
}

await main();
