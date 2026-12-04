import type { AxiosError } from "axios";
// eslint-disable-next-line import/named
export { AxiosError, CanceledError, create, type AxiosInstance } from "axios";

export function isAxiosError(error: unknown): error is AxiosError {
  return error instanceof Error && error.name === "AxiosError";
}
