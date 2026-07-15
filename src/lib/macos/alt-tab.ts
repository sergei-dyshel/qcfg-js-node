import { sortByKey } from "@sergei-dyshel/typescript/array";
import { ModuleLogger } from "../logging";
import { Subprocess } from "../subprocess-ns";

const ALT_TAB = "/Applications/AltTab.app/Contents/MacOS/AltTab";

const logger = new ModuleLogger();

export namespace AltTab {
  export interface Window {
    id: number;
    title: string;
    appName: string;
    appBundleId: string;
    position: [number, number];
    size: [number, number];
    isHidden: boolean;
    isMinimized: boolean;
    isFullscreen: boolean;
    isOnAllSpaces: boolean;
    isTabbed: boolean;
    lastFocusOrder: number;
    creationOrder: number;
    spaceIndexes: number[];
  }

  async function runAltTab(...args: string[]) {
    return Subprocess.run([ALT_TAB, ...args], { stderr: "pipe", stdout: "pipe", check: true });
  }

  export async function listWindows(): Promise<Window[]> {
    const result = await runAltTab("--detailed-list");
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const windows = JSON.parse(result.stdout!).windows as Window[];
    return sortByKey(windows, (win) => win.lastFocusOrder);
  }

  export async function getActiveWindow(): Promise<Window> {
    const activeWin = (await listWindows()).at(0)!;
    logger.debug("Active window", activeWin);
    return activeWin;
  }

  export async function getActiveWindowId(): Promise<number> {
    return (await getActiveWindow()).id;
  }

  export async function focusWindow(windowId: number) {
    await runAltTab(`--focus=${windowId.toString()}`);
  }
}
