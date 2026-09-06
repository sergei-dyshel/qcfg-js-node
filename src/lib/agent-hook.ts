/**
 * @file Shared helpers for the `agent-hook` command and its consumers.
 *
 *   Holds the notification-group naming used to dedupe and clear agent-hook OS notifications, plus
 *   the environment variable carrying the current VSCode window ID.
 */

import * as Alerter from "./macos/alerter";

/** Name of the environment variable carrying the current VSCode window ID. */
export const VSCODE_WINDOW_ID_ENV = "VSCODE_WINDOW_ID";

/**
 * Notification group ID used to dedupe agent-hook notifications for a given workspace folder.
 *
 * Both the hook (which shows the notification) and the extension (which clears it on focus) derive
 * the key from the same folder path, so it must be the workspace-folder root — not an arbitrary
 * subdirectory the agent happens to run in.
 */
export function agentHookNotificationGroup(folder: string) {
  return `agent-hook-${folder}`;
}

/** Dismiss any pending agent-hook notification for the given workspace folder. */
export async function agentHookClearNotification(folder: string) {
  await Alerter.remove(agentHookNotificationGroup(folder));
}
