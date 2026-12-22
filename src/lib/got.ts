import type { ExtendOptions, Got, RequestError } from "got";
import got from "got";
export type { ExtendOptions, Got, RequestError };

export { got };

export function isGotHTTPError(error: unknown): error is RequestError {
  return error instanceof Error && error.name === "HTTPError";
}
