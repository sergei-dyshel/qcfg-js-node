/**
 * @file AI agent hook notification command.
 *
 *   Auto-detects agent type (Claude Code or Codex) and event from input, shows an OS notification
 *   that the user can click to focus the window. Optionally holds a per-session lock from
 *   SessionStart to SessionEnd: a second agent that resumes a locked session is terminated, or
 *   takes the session over from the first. Does nothing when Claude Code runs in the VS Code
 *   Copilot harness, which notifies on its own.
 */

import { assertNotNull, checkNotNull, LoggableError } from "@sergei-dyshel/typescript/error";
import { sortObjectKeys } from "@sergei-dyshel/typescript/object";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { text } from "node:stream/consumers";
import { Alert, Cmd, Pushover, shlex, signalProcess, Ssh, StdioContext } from "../../lib";
import { agentHookNotificationGroup, VSCODE_WINDOW_ID_ENV } from "../../lib/agent-hook";
import { initCliConfig } from "../../lib/cli";
import { getConfig } from "../../lib/config";
import { exists } from "../../lib/filesystem";
import { LockFile } from "../../lib/lock";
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
import { optique as opt } from "../../lib/optique-ns";
import { untildify } from "../../lib/path";
import { MultiClient } from "../../lib/vscode-remote";
import {
  agentHookConfigSpec,
  SESSION_LOCK_SUFFIX,
  SESSION_LOCK_TAKEOVER_TIMEOUT_MS,
} from "./common";

/** Exit code used by a forwarded (`--remote`) run to signal that the user clicked the notification. */
const CLICKED_EXIT_CODE = 3;

/** Icon shown in the notification when the hook is fired from a vscode instance. */
const VSCODE_ICON = "/Applications/Visual Studio Code.app/Contents/Resources/Code.icns";

const AGENT_NAMES = ["claude", "codex"] as const;
type AgentType = (typeof AGENT_NAMES)[number];

const cli = opt.merge(
  opt.verbose(),
  opt.object({
    title: opt.optional(
      opt.option("--title", opt.string(), {
        description: opt.dedentMessage`
          Notification title (e.g. the target window name).
          Required for forwared (--remote) run.
          When omitted, taken from vscode window that has "cwd" as workspace folder, falling back to its basename.`,
      }),
    ),
    message: opt.optional(
      opt.option("--message", opt.string(), {
        description: opt.dedentMessage`
          Notification message body.
          If omitted, an auto-generated label based on the agent type and hook event is used.
          Required for forwared (--remote) run.`,
      }),
    ),
    hookName: opt.optional(
      opt.option("--hook-name", opt.string(), {
        description: opt.dedentMessage`
          Override agent hook event name (e.g. Claude hook event name like "PreToolUse").
          By default use the hook JSON input on stdin.`,
      }),
    ),
    agent: opt.optional(
      opt.option("--agent", opt.choice(AGENT_NAMES), {
        description: opt.dedentMessage`
          Which agent produced the hook.
          Overrides heuristic auto-detection based on env vars.`,
      }),
    ),
    // DEP: https://github.com/openai/codex/issues/34694 for async support in Codex
    async: opt.option("--async", {
      description: opt.dedentMessage`
        Show notification asynchronously
        (needed for some agents like Codex not supporting async hooks)`,
    }),
    agentPid: opt.optional(
      opt.option("--agent-pid", opt.integer({ min: 1, metavar: "PID" }), {
        description: opt.dedentMessage`
          PID of the agent process that fired the hook.
          Passed by an --async run to its child.
          Defaults to the parent process.`,
      }),
    ),
    logFile: opt.optional(
      opt.option("--log-file", opt.path(), {
        description: opt.dedentMessage`
          Path to log file.
          Use '-' to force logging to stderr.
          If omitted, logs to stderr when stderr is a TTY, otherwise to configured file.`,
      }),
    ),
    sshCommand: opt.optional(
      opt.option("--ssh-command", opt.string(), {
        description: opt.dedentMessage`
          Command to run on the reverse SSH host.
          Overrides configuration.
          By default use current binary name (resolved from PATH).`,
      }),
    ),
    // REFACTOR: rewrite the parser so that all dependent options for --remote are required by parser definition
    remote: opt.option("--remote", {
      description: opt.message`Mark this invocation as the forwarded run on the reverse SSH host.`,
    }),
    vscode: opt.option("--vscode", {
      description: opt.dedentMessage`
        Use the vscode notification icon.
        Set by the forwarding run when the hook fires from a vscode instance.
        Can be used for testing.`,
    }),
    forceFallback: opt.option("--force-fallback", {
      description: opt.dedentMessage`
        Skip the SSH reverse-tunnel notification
        and send a Pushover notification immediately.`,
    }),
    cwd: opt.optional(
      opt.option("--cwd", opt.string(), {
        description: opt.dedentMessage`
          Working directory of the agent session.
          Used to find the vscode instance serving it and to derive the fallback title (basename).
          When omitted, parsed from hook JSON input, falling back to the process cwd.
          Required for forwared (--remote) run.`,
      }),
    ),
  }),
);

type Options = opt.InferValue<typeof cli>;

const logger = RootLogger.get();

const config = getConfig(agentHookConfigSpec).agentHook;

/** Notification forwarding settings shared with the `alert` command. */
const alertConfig = getConfig(Alert.configSpec).alert;

async function main() {
  const options = opt.runProgram(cli, {
    brief: opt.message`Notify when an agent hook fires in an inactive window`,
  });

  try {
    await mainImpl(options);
  } catch (err) {
    // logging falls back to a default handler on first message if none was configured
    opt.handleError(err, options);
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

/** A background task reported by Claude Code in the hook input. */
interface BackgroundTask {
  id: string;
  type: string;
  status: string;
  description?: string;
  command?: string;
}

interface HookInput {
  session_id: string;
  transcript_path: string | null;
  cwd: string;
  permission_mode?: string;
  hook_event_name: HookEventName;
  model: string;
  /** Codex-specific */
  turn_id?: string;
  /** Claude-specific: background tasks still tracked by the session (e.g. on a Stop hook). */
  background_tasks?: BackgroundTask[];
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

/** Notification of a hook event, before it is delivered to the user. */
interface HookNotification {
  /** Notification message body. */
  message: string;

  /** Name of the hook event, when known. */
  hookName: string | undefined;

  /** Agent that fired the hook, when detected. */
  agent: AgentType | undefined;

  /** Working directory of the agent session. */
  cwd: string;
}

/** Whether the hook applies where the agent runs, and the orchestrator around the agent. */
type HookEnvironment =
  /** The hook does not apply here, and the reason has been logged. */
  | { skip: true }
  /** The hook applies here, inside the named orchestrator when there is one. */
  | { skip: false; orchestrator: string | undefined };

async function mainImpl(options: Options) {
  await initCliConfig();
  const loggingToStderr = await configureLogging(options);

  logger.debug("Started with command line", process.argv.slice(2));
  logger.debug("Parsed options", JSON.stringify(options, undefined, 2));
  logger.trace("Environment variables", sortObjectKeys(process.env));

  const environment = detectEnvironment(options);
  if (environment.skip) return;

  const agentPid = options.agentPid ?? process.ppid;

  if (options.async) {
    spawnAsyncChild(options, agentPid, loggingToStderr);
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

  const { notification, haveBackgroundTasks } = buildNotification(
    options,
    input,
    hookName,
    agent,
    environment.orchestrator,
  );

  // Session hooks produce no notification; they only maintain the session lock when it is enabled.
  if (hookName === "SessionStart" || hookName === "SessionEnd") {
    if (config.sessionLock) await lockSession(hookName, input, agentPid);
    else logger.info(`${hookName} hook, nothing to do`);
    return;
  }

  // A later hook notifies the user once the background tasks have finished.
  if (haveBackgroundTasks && config.skipWithBgTasks) {
    logger.info("Background tasks are still running, skipping notification");
    return;
  }

  await deliverNotification(notification, options, loggingToStderr);
}

/**
 * Detect whether the hook applies where the agent runs, and the orchestrator around the agent.
 */
function detectEnvironment(options: Options): HookEnvironment {
  // The VS Code Copilot harness sets AI_AGENT when it runs Claude Code. It shows its own
  // notifications and manages its sessions, so neither notifying nor session locking applies.
  if (process.env["AI_AGENT"] === "github_copilot_vscode_agent") {
    logger.info("Running in VS Code Copilot harness, skipping hook");
    return { skip: true };
  }

  // Detect whether the agent runs inside an orchestrator. The forwarded (--remote) run executes on
  // the origin host where orchestrator env vars are absent, so only check on the local invocation.
  const orchestrator = options.remote ? undefined : detectOrchestrator();
  if (orchestrator) {
    // An orchestrator injects its own hooks, so ours should not run inside one when skipping is on.
    if (config.skipInOrchestrator) {
      logger.info(`Running inside orchestrator (${orchestrator}), skipping hook`);
      return { skip: true };
    }
    logger.info(`Running inside orchestrator (${orchestrator})`);
  }
  return { skip: false, orchestrator };
}

/**
 * Spawn a detached child that runs this command again without `--async`.
 */
function spawnAsyncChild(options: Options, agentPid: number, loggingToStderr: boolean) {
  logger.debug("Spawning async child");
  const childArgs = process.argv.slice(1).filter((a) => a !== "--async");
  // The child is re-parented once this process exits, so its own parent is not the agent.
  if (options.agentPid === undefined) childArgs.push("--agent-pid", String(agentPid));
  const child = spawn(process.argv[0], childArgs, {
    detached: true,

    /**
     * When not logging to stderr, detach from stdout/stderr to return immediately
     */
    stdio: loggingToStderr ? "inherit" : ["inherit", "ignore", "ignore"],
  });
  child.unref();
}

/**
 * Build the hook event's notification: its message and the agent session's working directory.
 */
function buildNotification(
  options: Options,
  input: HookInput | undefined,
  hookName: string | undefined,
  agent: AgentType | undefined,
  orchestrator: string | undefined,
) {
  // A Stop hook can fire while background tasks are still running; flag that in the notification.
  const haveBackgroundTasks = input?.background_tasks?.some((task) => task.status === "running");
  const message =
    getMessage(options, hookName, agent) +
    (orchestrator ? ` (${orchestrator})` : "") +
    (haveBackgroundTasks ? " (have BG tasks)" : "");
  logger.info(`Message: ${message}`);

  // Working directory of the agent session. The forwarded run executes on the origin host, so its own
  // process cwd is unrelated to the agent session — the origin always passes --cwd.
  if (options.remote) assertNotNull(options.cwd, "cwd is required when running remotely");

  /**
   * For Claude Code prefer CLAUDE_PROJECT_DIR: the hook input's cwd tracks the session's current
   * working directory, which tools can change, breaking vscode-window and tmux-pane detection.
   * CLAUDE_PROJECT_DIR stays pinned to the project root for the whole session.
   *
   * See https://code.claude.com/docs/en/hooks#reference-scripts-by-path.
   */
  const claudeProjectDir = agent === "claude" ? process.env["CLAUDE_PROJECT_DIR"] : undefined;
  const cwd = options.cwd ?? claudeProjectDir ?? input?.cwd ?? process.cwd();
  logger.info(`Working directory: ${cwd}`);

  return {
    /** Notification of the hook event, before it is delivered to the user. */
    notification: { message, hookName, agent, cwd } satisfies HookNotification,

    /** Whether the session still has background tasks running. */
    haveBackgroundTasks,
  };
}

/**
 * Show the notification of the hook, or forward it over SSH, and focus its window on a click.
 */
async function deliverNotification(
  notification: HookNotification,
  options: Options,
  loggingToStderr: boolean,
) {
  const { message, cwd } = notification;

  /**
   * The forwarded (--remote) run runs on origin (SSH-ing) host. The VScode extension host runs on
   * remote machine, so it doesn't look up a remote client and instead trusts the title/cwd passed
   * to it and passes notification result back.
   */
  if (options.remote) {
    logger.info("Invoked remotely");
    // Title is the window name passed by the origin, falling back to the cwd basename.
    const clicked = await showNotification(message, options.title ?? basename(cwd), cwd, {
      vscode: options.vscode,
    });
    if (clicked) {
      logger.info("Notification clicked, signaling origin via exit code");
      process.exitCode = CLICKED_EXIT_CODE;
    }
    return;
  }

  /**
   * Resolve the vscode instance that has cwd as workspace folder. The VSCODE_CWD env is set by both
   * local vscode and a vscode server running over an SSH connection.
   *
   * {@link Options.vscode} overrides this for most purposes (can be used for testing).
   */
  const fromVscode = process.env[VSCODE_WINDOW_ID_ENV] !== undefined;
  const resolved = fromVscode ? await resolveVscodeInstance(cwd) : undefined;
  const client = resolved?.client;
  const folder = resolved?.folder ?? cwd;

  // Fall back to the cwd basename when no instance was identified; a vscode terminal whose instance
  // couldn't be reached gets a `(vscode)` marker.
  const title =
    client?.info.workspaceName ??
    (fromVscode || options.vscode ? `${basename(cwd)} (vscode)` : basename(cwd));
  logger.info(`Notification title: ${title}`);

  if (client?.info.focused) {
    logger.info("Target window is already focused, skipping notification");
    return;
  }

  const clicked =
    process.env["SSH_CONNECTION"] === undefined
      ? await showNotification(message, title, folder, { vscode: fromVscode })
      : await forwardOverSsh(notification, title, fromVscode, options, loggingToStderr);
  logger.info(`Notification clicked: ${clicked}`);
  if (!clicked || !client) return;
  logger.info("Focusing target window via remote API");
  await client.trpc.focus.mutate();
}

/**
 * Forward the notification to the reverse SSH host and report whether the user clicked it.
 */
async function forwardOverSsh(
  notification: HookNotification,
  title: string,
  fromVscode: boolean,
  options: Options,
  loggingToStderr: boolean,
) {
  const { message, hookName, agent, cwd } = notification;
  logger.info("Detected SSH connection");
  if (options.forceFallback) {
    await sendPushover(message, cwd);
    return false;
  }

  // Forward the hook to the reverse SSH host so the notification is shown on the Mac. The
  // forwarded run reports a click via its exit code; on transport failure fall back to Pushover.
  /**
   * IMPROVE: rebuild this function and {@link showNotification} on {@link Alert.send} once it can
   * report clicks; Alert is one-way for now and agent-hook focuses the window on click.
   */
  const sshHost = alertConfig.sshHost;
  checkNotNull(sshHost, "SSH reverse tunnel host (alert.sshHost) is not configured");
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
      remote: true,
      message,
      hookName,
      agent,
      title,
      vscode: fromVscode || options.vscode,
      logFile: loggingToStderr ? "-" : undefined,
      verbose: options.verbose,
      cwd,
    }),
  );
  // add logging prefix when logging to stderr to distinguish local from remote logs
  const result = await StdioContext.runWithPrefix("{remote} ", () =>
    Ssh.runCommand(sshHost, command, {
      log: { shouldLog: true, logLevel: LogLevel.DEBUG },
      source: alertConfig.sshSource,
    }),
  );
  let clicked = false;
  if (result.exitCode === CLICKED_EXIT_CODE) {
    clicked = true;
  } else if (result.exitCode === 0) {
    logger.info("Remote command finished");
  } else {
    logger.error(`Remote command failed with exit code ${result.exitCode}`);
    await sendPushover(message + " (SSH failed)", cwd);
  }
  // BUG: investigate why process hangs here for a couple of seconds before exiting
  return clicked;
}

/**
 * Resolve the vscode instance serving the given cwd and the workspace folder that contains it.
 *
 * Returns `undefined` when no running instance serves the path (or discovery fails).
 */
async function resolveVscodeInstance(cwd: string) {
  try {
    const multiClient = await MultiClient.connect();
    const resolved = multiClient.findClientAndFolderByPath(cwd);
    if (resolved) {
      logger.info(`Resolved instance "${resolved.client.info.workspaceName}" for folder`, [
        resolved.folder,
      ]);
    } else {
      logger.warn("No vscode instance serves the working directory");
    }
    return resolved;
  } catch (err) {
    logger.warn(`Failed to connect to vscode instances: ${String(err)}`);
    return undefined;
  }
}

/**
 * Hold the agent session lock from SessionStart until SessionEnd.
 */
async function lockSession(
  hookName: "SessionStart" | "SessionEnd",
  input: HookInput | undefined,
  agentPid: number,
) {
  if (!input?.transcript_path) {
    logger.info(`${hookName} hook input has no transcript path, skipping session lock`);
    return;
  }

  /**
   * When starting new session, it's transcript file is not created yet, but we lock anyway
   */
  const transcriptDir = dirname(input.transcript_path);
  if (!(await exists(transcriptDir))) {
    logger.info(`Transcript directory does not exist yet: ${transcriptDir}`);
    await mkdir(transcriptDir, { recursive: true });
  }

  const lockFile = new LockFile(input.transcript_path + SESSION_LOCK_SUFFIX, { pid: agentPid });
  logger.info(`Session lock file (agent PID ${agentPid})`, [lockFile.path]);

  if (hookName === "SessionEnd") {
    // the lock is taken on SessionStart, so here only check that this agent still holds it
    if (!(await lockFile.checkLocked())) {
      const ownerPid = await lockFile.getOwnerPid();
      if (ownerPid === undefined) logger.info("Session is not locked, nothing to release");
      else logger.warn(`Session is unexpectedly locked by another agent (PID ${ownerPid})`);
      return;
    }
    await lockFile.unlock();
    logger.info("Session lock released");
    return;
  }

  // The lock records the agent PID as its owner, so it stays held after this hook exits. The
  // first attempt fails at once when another live agent holds it.
  let handle = await lockFile.tryLock();
  if (!handle && config.sessionLockTakeover) {
    const ownerPid = await lockFile.getOwnerPid();
    if (ownerPid !== undefined) {
      logger.warn(
        `Session is locked by another agent (PID ${ownerPid}), terminating it to take over`,
      );
      // XXX: verify that the PID still belongs to an agent, as a reused PID is terminated too
      signalProcess(ownerPid, "SIGTERM");
    }
    // The lock is reclaimed once the terminated agent exits or its SessionEnd hook releases it.
    handle = await lockFile.tryLock({ timeoutMs: SESSION_LOCK_TAKEOVER_TIMEOUT_MS });
  }
  if (!handle) {
    logger.error(`Session is locked by another agent, terminating agent (PID ${agentPid})`);
    process.kill(agentPid, "SIGTERM");
    process.exitCode = 1;
    return;
  }
  logger.info("Session locked");
}

/** Show the OS notification and report whether the user clicked it. */
async function showNotification(
  message: string,
  title: string,
  folder: string,
  options?: { vscode?: boolean },
) {
  const clicked = await Alerter.simpleMessage(message, {
    title,
    group: agentHookNotificationGroup(folder),
    appIcon: options?.vscode ? VSCODE_ICON : undefined,
  });
  if (clicked) logger.debug("User clicked on notification");
  return clicked;
}

/**
 * Register the log handler for the log file or stderr and report whether it logs to stderr.
 */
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

async function sendPushover(message: string, cwd: string) {
  if (Pushover.configured()) {
    logger.info("Falling back to Pushover");
    await Pushover.sendMessage(message, { title: basename(cwd) });
  } else {
    logger.warn("Pushover is not configured");
  }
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

  let msg = "";
  switch (agent) {
    case "claude":
      msg = "Claude code: ";
      break;
    case "codex":
      msg = "Codex: ";
      break;
    case undefined:
      msg = "Agent: ";
  }
  msg += hookName ?? "event";

  return msg;
}

const cmdSchema = Cmd.schema({
  message: Cmd.string(),
  hookName: Cmd.string(),
  agent: Cmd.string(),
  remote: Cmd.boolean(),
  title: Cmd.string(),
  vscode: Cmd.boolean(),
  logFile: Cmd.string(),
  verbose: Cmd.count(),
  cwd: Cmd.string(),
});

/**
 * Detect which agent (if any) is running this hook.
 */
function detectAgent(options: Options, input?: HookInput): AgentType | undefined {
  if (options.agent) return options.agent;
  if (process.env["CLAUDECODE"]) return "claude";
  /**
   * Codex doesn't set specific env vars, so we resort to unofficial heuristics
   *
   * XXX: Consider additional heuristic: search for ".codex/tmp/arg0" in PATH
   */
  if (input?.turn_id || input?.model.startsWith("openai.")) return "codex";
  return undefined;
}

/** Environment variables that signal the agent runs inside an orchestrator, by orchestrator name. */
const ORCHESTRATOR_ENV_VARS: Record<string, string> = {
  PASEO_AGENT_ID: "Paseo",
};

/**
 * Detect whether the agent runs inside an orchestrator.
 *
 * Returns the orchestrator's name when one is detected, otherwise `undefined`. An orchestrator
 * injects its own hooks, so ours should not run inside one.
 */
function detectOrchestrator(): string | undefined {
  for (const [envVar, name] of Object.entries(ORCHESTRATOR_ENV_VARS)) {
    if (process.env[envVar] !== undefined) return name;
  }
  return undefined;
}

await main();
