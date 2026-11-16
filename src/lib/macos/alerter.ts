import { assert, fail } from "@sergei-dyshel/typescript/error";
import { once } from "node:events";
import { Cmd } from "../cmdline-builder-ns";
import { Subprocess } from "../subprocess-ns";

/** Options shaping the notification itself, whichever way it is sent. */
export interface SendOptions {
  /** Notification title. Defaults to `Terminal`. */
  title?: string;

  /** Notification subtitle. */
  subtitle?: string;

  /** Name of a sound from Sound Preferences, or `default` for the default notification sound. */
  sound?: string;

  /** Group ID; old notifications with the same ID will be removed. */
  group?: string;

  /**
   * Bundle identifier of the application to show as the sender, including its icon.
   *
   * NOTE: Click the notification will reveal app window
   */
  sender?: string;

  /** URL of an image to display instead of the application icon (Mavericks+ only). */
  appIcon?: string;

  /** URL of an image to display attached to the notification (Mavericks+ only). */
  contentImage?: string;

  /** Close the notification after this many seconds. */
  timeout?: number;

  /** Deliver the notification after this many seconds. */
  delay?: number;

  /** Deliver at a specific time. Formats: `HH:mm` or `yyyy-MM-dd HH:mm`. */
  at?: string;

  /** Send the notification even if Do Not Disturb is enabled. */
  ignoreDnd?: boolean;
}

/** Options for how the user answers the notification: its actions, reply field and close button. */
export interface ReplyOptions {
  /** Display the notification as a reply type alert, using this value as the placeholder. */
  reply?: string;

  /** Notification actions; multiple values render as a dropdown. */
  actions?: readonly string[];

  /** Title of the actions dropdown (only when multiple actions are provided). */
  dropdownLabel?: string;

  /** Label of the notification close button. */
  closeLabel?: string;
}

/** Options for {@link rawMessage}. */
export type MessageOptions = SendOptions & ReplyOptions;

/**
 * How the user activated/dismissed the notification, as reported by `alerter`.
 *
 * More variants may exist; this list is based on observed runs.
 */
export type ActivationType = "actionClicked" | "closed" | "contentsClicked" | "timeout" | "replied";

/** Parsed result of `alerter --json --message ...`. */
export interface MessageResult {
  /** How the user activated/dismissed the notification. */
  activationType: ActivationType;

  /**
   * Raw timestamp when the notification was delivered (alerter format, e.g. `"2026-06-09 10:40:18
   * PM -0700"`).
   */
  deliveredAt: string;

  /**
   * Raw timestamp when the notification was activated (same format as
   * {@link MessageResult.deliveredAt}).
   */
  activationAt: string;

  /**
   * For `actionClicked`: clicked action label (or `""` if no actions were defined). For `closed`:
   * close-button label. For `replied`: reply text.
   */
  activationValue?: string;

  /**
   * Zero-based index of the clicked action when multiple actions are defined. Emitted by alerter as
   * a string, e.g. `"1"`.
   */
  activationValueIndex?: string;
}

/** Options for {@link simpleMessage}, without interaction-shaping fields. */
export type SimpleMessageOptions = SendOptions & {
  /** Override single button label inside notification. Defaults to "Show" */
  action?: string;
};

/**
 * Send a notification with the given message text and parse the JSON activation result.
 *
 * This is a low-level function. In most cases more high-level wrappers should be used instead.
 */
export async function rawMessage(text: string, options?: MessageOptions): Promise<MessageResult> {
  const result = await runAlerter(
    "--message",
    text,
    ...Cmd.build(messageSchema, { ...options, json: true, actions: options?.actions?.join(",") }),
  );
  return JSON.parse(result.stdout!) as MessageResult;
}

/**
 * Send a plain notification and report whether the user clicked it.
 *
 * Returns `true` if the user clicked the notification body, `false` if it was dismissed (close
 * button) or timed out.
 */
export async function simpleMessage(
  text: string,
  options?: SimpleMessageOptions,
): Promise<boolean> {
  const result = await rawMessage(text, {
    ...options,
    actions: options?.action ? [options.action] : undefined,
  });
  switch (result.activationType) {
    case "contentsClicked":
      // user clicked on notification body
      return true;
    case "actionClicked":
      // user clicked on action button
      assert(
        result.activationValue === (options?.action ?? ""),
        "Unexpected activation value",
        result,
      );
      return true;
    case "closed":
    case "timeout":
      return false;
    case "replied":
  }
  fail(`Unexpected alerter response`, result);
}

/**
 * Post a notification without waiting for the user to react to it.
 */
export async function oneWayMessage(text: string, options?: SendOptions) {
  // Detached with its stdio ignored, so the caller (and an SSH session it runs in) can exit while
  // the notification is still up. The detached alerter still honors a timeout and closes the
  // notification itself. A failed spawn (e.g. alerter not installed) rejects the `once`.
  const proc = Subprocess.spawn(
    [ALERTER, "--message", text, ...Cmd.build(messageSchema, options)],
    { detached: true, stdin: "ignore", stdout: "ignore", stderr: "ignore", signal: null },
  );
  await once(proc, "spawn");
  proc.unref();
}

/** Remove a notification with the specified group ID. */
export async function remove(id: string) {
  return runAlerter("--remove", id);
}

/** List delivery info for the given group ID, or use undefined to list all notifications. */
export async function list(id?: string) {
  return runAlerter("--list", id ?? "ALL");
}

// PRIVATE

const ALERTER = "alerter";

async function runAlerter(...args: string[]) {
  return Subprocess.run([ALERTER, ...args], { check: true, stdout: "pipe", stderr: "pipe" });
}

const messageSchema = Cmd.schema({
  reply: Cmd.string(),
  actions: Cmd.string(),
  dropdownLabel: Cmd.string(),
  title: Cmd.string(),
  subtitle: Cmd.string(),
  closeLabel: Cmd.string(),
  sound: Cmd.string(),
  group: Cmd.string(),
  sender: Cmd.string(),
  appIcon: Cmd.string(),
  contentImage: Cmd.string(),
  timeout: Cmd.number(),
  delay: Cmd.number(),
  at: Cmd.string(),
  json: Cmd.boolean(),
  ignoreDnd: Cmd.boolean(),
});
