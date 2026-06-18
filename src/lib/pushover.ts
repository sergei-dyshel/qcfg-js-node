/**
 * @file Pushover (https://pushover.net/) notifications client
 *
 *   Implements API from https://pushover.net/api.
 */

import { LoggableError } from "@sergei-dyshel/typescript/error";
import { zod } from "@sergei-dyshel/typescript/zod";
import { AsyncContext } from "./async-context";
import { getConfig, property, section } from "./config";
import { got, isGotHTTPError } from "./got";

/**
 * Pushover message priority values, with semantic names for each numeric level.
 */
export const Priority = {
  Lowest: -2,
  Low: -1,
  Normal: 0,
  High: 1,
  Emergency: 2,
} as const;

/** Pushover message priority. */
export type Priority = (typeof Priority)[keyof typeof Priority];

/**
 * Built-in Pushover notification sound names.
 *
 * See https://pushover.net/api#sounds.
 *
 * Custom user-uploaded sound names are also accepted as plain strings.
 */
export type BuiltinSound =
  | "pushover"
  | "bike"
  | "bugle"
  | "cashregister"
  | "classical"
  | "cosmic"
  | "falling"
  | "gamelan"
  | "incoming"
  | "intermission"
  | "magic"
  | "mechanical"
  | "pianobar"
  | "siren"
  | "spacealarm"
  | "tugboat"
  | "alien"
  | "climb"
  | "persistent"
  | "echo"
  | "updown"
  | "vibrate"
  | "none";

/** Notification sound name; either a {@link BuiltinSound} or a custom user-uploaded sound name. */
export type Sound = BuiltinSound | (string & {});

/** Message body formatting; HTML and monospace are mutually exclusive in the Pushover API. */
export type MessageFormat = "html" | "monospace";

/** Options for sending a Pushover message. */
export interface MessageOptions {
  /** Application API token; defaults to `pushover.token` config. */
  token?: string;

  /** User or group key to send the message to; defaults to `pushover.user` config. */
  user?: string;

  /** Device name to send only to that device instead of all active devices. */
  device?: string;

  /** Message title; defaults to the application name configured in Pushover. */
  title?: string;

  /** Message priority from silent (-2) through emergency (2). */
  priority?: Priority;

  /** Retry interval in seconds for emergency-priority messages. */
  retry?: number;

  /** Seconds before an unacknowledged emergency-priority message stops retrying. */
  expire?: number;

  /** Notification sound name to override the user's default sound. */
  sound?: Sound;

  /** Unix timestamp, or Date, to display instead of the time Pushover receives the message. */
  timestamp?: number | Date;

  /** Seconds the message will live before being deleted automatically. */
  ttl?: number;

  /** Supplementary URL to show with the message. */
  url?: string | URL;

  /** Title to display for the supplementary URL. */
  urlTitle?: string;

  /** Message body styling; mutually exclusive HTML or monospace formatting. */
  format?: MessageFormat;

  /** API endpoint override for tests and demos. */
  endpoint?: string | URL;
}

/** Pushover Message API success response. */
export interface Response {
  status: 1;
  request: string;
  receipt?: string;
}

/** Pushover Message API error response body. */
export interface ErrorResponse {
  status: number;
  request?: string;
  errors?: string[];
}

export const pushoverConfigSpec = section({
  pushover: section({
    token: property({
      schema: zod.string().min(1),
      description: "Pushover application API token",
    }),
    user: property({
      schema: zod.string().min(1),
      description: "Pushover user or group key",
    }),
    device: property({
      schema: zod.string().min(1),
      description: "Default Pushover device name",
    }),
  }),
});

/**
 * Send a message through the Pushover Message API.
 */
export async function sendMessage(message: string, options?: MessageOptions): Promise<Response> {
  const payload = buildPayload(message, options);

  let gotResponse;
  try {
    gotResponse = await got.post<unknown>(options?.endpoint ?? MESSAGE_ENDPOINT, {
      json: payload,
      responseType: "json",
      signal: AsyncContext.getSignal(),
    });
  } catch (err) {
    if (isGotHTTPError(err)) {
      // Pushover returns 4xx with a JSON ErrorResponse body for invalid input; surface that as
      // ServiceError. 5xx (and any other failure without a parsable error body) becomes HttpError.
      const body = err.response?.body;
      if (isErrorResponse(body)) {
        throw new ServiceError("Pushover message request failed", body);
      }
      throw new HttpError("Pushover HTTP request failed", { cause: err });
    }
    throw err;
  }

  const body = gotResponse.body;
  if (!isSuccessResponse(body)) {
    throw new ServiceError("Pushover message request failed", body as ErrorResponse);
  }
  return body;
}

/** Base class for all errors thrown by this module. */
export class Error extends LoggableError {
  protected static override namePrefix = "Pushover.";
}

/** Error thrown when the underlying HTTP request to the Pushover service fails. */
export class HttpError extends Error {
  constructor(message: string, options: { cause: unknown }) {
    super(message, { cause: options.cause });
  }
}

/** Error thrown when the Pushover service returns a failed response. */
export class ServiceError extends Error {
  constructor(
    message: string,
    readonly response: ErrorResponse,
  ) {
    super(message, { data: [response] });
  }
}

// PRIVATE

type Payload = Record<string, number | string | undefined>;

const MESSAGE_ENDPOINT = "https://api.pushover.net/1/messages.json";

const config = getConfig(pushoverConfigSpec).pushover;

/**
 * Check if Pushover is configured by user
 */
export function configured() {
  return !!config.token && !!config.user;
}

function buildPayload(message: string, options: MessageOptions = {}): Payload {
  const token = options.token ?? config.token;
  const user = options.user ?? config.user;

  if (!token) throw new Error("Pushover application API token is not configured");
  if (!user) throw new Error("Pushover user or group key is not configured");

  return {
    token,
    user,
    message,
    device: options.device ?? config.device,
    title: options.title,
    priority: options.priority,
    retry: options.retry,
    expire: options.expire,
    sound: options.sound,
    timestamp: formatTimestamp(options.timestamp),
    ttl: options.ttl,
    url: options.url?.toString(),
    url_title: options.urlTitle,
    html: options.format === "html" ? 1 : undefined,
    monospace: options.format === "monospace" ? 1 : undefined,
  };
}

function formatTimestamp(timestamp: number | Date | undefined) {
  if (timestamp instanceof Date) return Math.floor(timestamp.getTime() / 1000);
  return timestamp;
}

/** In accordance with https://pushover.net/api#response */
function isSuccessResponse(body: unknown): body is Response {
  return (
    getResponseStatus(body) === 1 && typeof (body as { request?: unknown }).request === "string"
  );
}

/** In accordance with https://pushover.net/api#response */
function isErrorResponse(body: unknown): body is ErrorResponse {
  const status = getResponseStatus(body);
  return status !== undefined && status !== 1;
}

/**
 * Extract the numeric `status` field from a Pushover response body, or `undefined` if the body is
 * not an object with a numeric `status`.
 */
function getResponseStatus(body: unknown): number | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const status = (body as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}
