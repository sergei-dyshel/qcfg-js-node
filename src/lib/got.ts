import type { ExtendOptions, Got, RequestError } from "got" with { "resolution-mode": "require" };

export type { ExtendOptions, Got, RequestError };

export async function getGot() {
  return await import("got");
}

export function isGotHTTPError(error: unknown): error is RequestError {
  return error instanceof Error && error.name === "HTTPError";
}
