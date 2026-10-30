import { UserCancelError } from "@sergei-dyshel/typescript/error";
import { createInterface } from "node:readline/promises";
import { isTTY } from "./common";

/**
 * Ask a yes/no question at the terminal, else return `default_` or throw {@link UserCancelError}.
 */
export async function confirmYesNo(prompt: string, default_?: boolean) {
  // a confirmation comes only from a user at a terminal, never from redirected input
  if (!isTTY()) {
    if (default_ !== undefined) return default_;
    throw new UserCancelError(`Cannot ask for confirmation without a terminal: ${prompt}`);
  }
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  // add space between prompt and input
  if (prompt === prompt.trimEnd()) prompt += " ";
  try {
    for (;;) {
      const ans = await readline.question(prompt);
      if (ans.trim() === "" && default_ !== undefined) return default_;
      if (["y", "yes"].includes(ans.toLowerCase())) return true;
      if (["n", "no"].includes(ans.toLowerCase())) return false;
      readline.write("Invalid answer! Please enter yes/no(y/n).\n");
    }
  } finally {
    readline.close();
  }
}
