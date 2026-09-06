import { zod } from "@sergei-dyshel/typescript/zod";
import { property, section } from "../../lib/config";
import { logLevelSchema } from "../../lib/logging";

/** Configuration consumed by the agent hook command. */
export const agentHookConfigSpec = section({
  agentHook: section({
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
