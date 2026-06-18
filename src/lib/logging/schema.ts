import { zod } from "@sergei-dyshel/typescript/zod";
import { LogLevels } from "./core";

export const logLevelSchema = zod.enum(LogLevels.strings as unknown as [string, ...string[]]);
