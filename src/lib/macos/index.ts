import { AltTab } from "./alt-tab";

export * as Alerter from "./alerter";

export async function focusWindow(windowId: number) {
  await AltTab.focusWindow(windowId);
}

export async function getActiveWindowId() {
  return AltTab.getActiveWindowId();
}
