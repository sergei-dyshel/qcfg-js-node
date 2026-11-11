/**
 * Check whether the stream is a terminal, or without one, whether stdin, stdout and stderr all are.
 */
export function isTTY(stream?: { isTTY?: boolean }): boolean {
  // off a terminal `.isTTY` is undefined, although Node's types declare it a boolean
  if (stream) return stream.isTTY ?? false;
  return isTTY(process.stdout) && isTTY(process.stdin) && isTTY(process.stderr);
}
