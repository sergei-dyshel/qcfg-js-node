import { spawnSync } from "node:child_process";

// eslint-disable-next-line @typescript-eslint/require-await
async function callHammerspoon(funcName: string, ...args: Array<number | string>) {
  const params = args
    .map((x) => {
      if (typeof x === "number") return x.toString();
      return JSON.stringify(x);
    })
    .join(", ");
  const callExpr = `${funcName}(${params})`;
  // XXX: for some reason calling async makes `hs` command stuck
  const result = spawnSync("hs", ["-c", callExpr], { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`hs command failed with code ${result.status}: ${result.stderr}`);
  }
  return result;
}

export async function focusWindow(windowId: number) {
  await callHammerspoon("ipcFocusWindow", windowId);
}

export async function getActiveWindowId() {
  const result = await callHammerspoon("ipcGetWindowId");
  return Number(result.stdout);
}
