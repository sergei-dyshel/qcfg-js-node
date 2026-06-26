import { LoggableError } from "@sergei-dyshel/typescript/error";
import { allowGlobalImports, importGlobalModule } from "./import";
import type { Command, Runner } from "./runner";
import type { Subprocess } from "./subprocess-ns";

/**
 * Run POSIX exec call. See {@link https://www.npmjs.com/package/@triggi/native-exec}.
 */
export async function nativeExec(
  command: Command,
  newEnv?: Record<string, string>,
): Promise<never> {
  // see https://github.com/olisto/native-exec/blob/master/index.js
  allowGlobalImports();
  const nativeExec =
    await importGlobalModule<
      (exec: string, env: Record<string, string> | undefined, args: string[]) => void
    >("@triggi/native-exec");
  if (typeof command === "string") nativeExec("/bin/sh", newEnv, ["-c", command]);
  else nativeExec(command[0], newEnv, command.slice(1));
  throw new Error("if reached here, native exec did not work");
}

/**
 * Same as {@link nativeExec} but with signature suitable to be used as a {@link Runner}.
 *
 * NOTE: Any options are ignored.
 */
export function nativeExecRunner(
  command: Command,
  _?: Subprocess.SubprocessRunOptions,
): Promise<Subprocess.SubprocessRunResult> {
  void nativeExec(command);
  // we will not get here anyway
  return Promise.resolve(undefined as unknown as Subprocess.SubprocessRunResult);
}

export class GlobalModuleRequireError extends LoggableError {}
