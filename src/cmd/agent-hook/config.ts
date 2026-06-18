/**
 * @file Configuration spec for the agent hook command.
 */

import { zod } from "@sergei-dyshel/typescript/zod";
import { property, section } from "../../lib/config";
import { logLevelSchema } from "../../lib/logging";

/** Configuration consumed by the agent hook command. */
export const agentHookConfigSpec = section({
  agentHook: section({
    logFile: property({
      schema: zod.string().min(1),
      description: "Path to log file",
    }),
    logLevel: property({
      schema: logLevelSchema,
      description: "Default log level",
    }),
    sshHost: property({
      schema: zod.string(),
      description: "SSH host for reverse tunnel",
    }),
    sshSource: property({
      schema: zod.string(),
      description: "Env file to source when running over reverse SSH tunnel",
    }),
    sshCommand: property({
      schema: zod.array(zod.string()),
      description: "SSH command to run over reverse tunnel",
    }),
  }),
});
