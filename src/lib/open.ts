import type { Options as OpenOptions } from "open" with { "resolution-mode": "require" };

/**
 * Open url/file/app in cross-platform way. Uses https://github.com/sindresorhus/open
 */
export async function open(target: string, options?: OpenOptions) {
  const Open = await import("open");
  return Open.default(target, options);
}
