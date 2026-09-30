import { createInterface } from "node:readline/promises";

export async function confirmYesNo(prompt: string, default_?: boolean) {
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
