import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { configPath, isConfigProviderSet, setConfigProvider } from "./config";

/** Name of the local config file looked up in the current directory and its parents. */
const LOCAL_CONFIG_FILENAME = ".qcfg.json";

// REFACTOR: consolidate with prompt.ts

export async function prompt(question: string) {
  const rl = createInterface(process.stdin, process.stdout);
  try {
    // BUG: no isTTY() check, so without a terminal (e.g. stdin from /dev/null) this never settles
    return await rl.question(question);
  } finally {
    // need to close readline otherwise it hangs
    rl.close();
  }
}

export async function confirm(question: string) {
  if (question.trimEnd() === question) {
    // if no whitespace in the end, add a space to separate answer
    question = question + " ";
  }
  for (;;) {
    const answer = await prompt(question);
    switch (answer.toLowerCase()) {
      case "y":
      case "yes":
        return true;
      case "n":
      case "no":
        return false;
      default:
        console.log(`Invalid answer: ${answer}, expecting (y/n/yes/no)`);
    }
  }
}
export async function initCliConfig() {
  if (isConfigProviderSet()) return;

  // Local `.qcfg.json` files in the current directory and its parents take precedence over the
  // global config, with the current directory taking precedence over its parents.
  const localDirs = [];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    localDirs.push(dir);
    if (dirname(dir) === dir) break;
  }

  setConfigProvider(
    await configPath(localDirs, { filenames: [LOCAL_CONFIG_FILENAME], verbose: true }),
    await configPath(process.env["QCFG_JS_CONFIG_PATH"]),
  );
}
