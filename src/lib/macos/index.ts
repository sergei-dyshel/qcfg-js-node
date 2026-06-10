import { AltTab } from "./alt-tab";

export async function focusWindow(windowId: number) {
  await AltTab.focusWindow(windowId);
}

export async function getActiveWindowId() {
  return AltTab.getActiveWindowId();
}
