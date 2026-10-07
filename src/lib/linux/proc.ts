import { readlink } from "node:fs/promises";
import { isErrnoException } from "../error";

/** Current working directory of a process, `undefined` when the process does not exist. */
export async function cwd(pid: number) {
  try {
    return await readlink(`/proc/${pid}/cwd`);
  } catch (err) {
    if (isErrnoException(err) && err.code === "ENOENT") return undefined;
    throw err;
  }
}
