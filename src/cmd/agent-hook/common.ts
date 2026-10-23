import { zod } from "@sergei-dyshel/typescript/zod";
import { property, section } from "../../lib/config";
import { logLevelSchema } from "../../lib/logging";

/** Suffix appended to the session transcript path to name the session lock file. */
export const SESSION_LOCK_SUFFIX = ".agent-hook.lock";

/** Configuration consumed by the agent hook command. */
export const agentHookConfigSpec = section({
  agentHook: section({
    skipInOrchestrator: property({
      schema: zod.boolean(),
      default: false,
      description:
        "Skip the hook when the agent runs inside an orchestrator. " +
        "An orchestrator (detected via environment variables such as PASEO_AGENT_ID) injects its own hooks, " +
        "so ours need not run. When false, the hook still runs and the orchestrator name is appended to the notification. " +
        "Off by default.",
    }),
    skipWithBgTasks: property({
      schema: zod.boolean(),
      default: false,
      description:
        "Skip the notification while the agent still has background tasks running (e.g. on a Stop hook). " +
        "The user is notified by the next hook that fires with no background tasks running. " +
        'When false, the notification is shown with a "(have BG tasks)" suffix. ' +
        "Off by default.",
    }),
    sessionLock: property({
      schema: zod.boolean(),
      default: false,
      description:
        "Lock the agent session from SessionStart until SessionEnd. " +
        `The lock file is the session transcript path with an ${SESSION_LOCK_SUFFIX} suffix and is owned by the agent process. ` +
        "When another live agent process already holds the lock, the agent is terminated. " +
        "Not applied when Claude Code runs in the VS Code Copilot harness.",
    }),
    logFile: property({
      schema: zod.string().min(1),
      description:
        "Default log file path. Used when --log-file is not given and stderr is not a TTY.",
    }),
    logLevel: property({
      schema: logLevelSchema,
      description: "Default base log level. Verbose flags (-v) add on top of this level.",
    }),
    sshHost: property({
      schema: zod.string(),
      description:
        "Reverse SSH tunnel host to forward the hook to when running inside an SSH session",
    }),
    sshSource: property({
      schema: zod.string(),
      description:
        "File to source on the reverse SSH host before invoking the forwarded command (e.g. to set up PATH or environment variables).",
    }),
    sshCommand: property({
      schema: zod.array(zod.string()),
      description:
        "Command to run on the reverse SSH host when forwarding the hook. Overridable via --ssh-command. " +
        "Defaults to invoking the hook binary's own path (base name) on the remote side. " +
        "Agent-specific overrides (agentHook.claude.sshCommand, agentHook.codex.sshCommand) take precedence over this.",
    }),
    claude: section({
      sshCommand: property({
        schema: zod.array(zod.string()),
        description:
          "Claude-specific override for agentHook.sshCommand. When set, used instead of the generic sshCommand for hooks fired by Claude Code.",
      }),
    }),
    codex: section({
      sshCommand: property({
        schema: zod.array(zod.string()),
        description:
          "Codex-specific override for agentHook.sshCommand. When set, used instead of the generic sshCommand for hooks fired by Codex.",
      }),
    }),
  }),
});
