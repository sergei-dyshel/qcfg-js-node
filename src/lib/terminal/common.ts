/**
 * Check whether the stream is a terminal, or without one, whether stdin, stdout and stderr all are.
 */
export function isTTY(stream?: { isTTY?: boolean }): boolean {
  // off a terminal `.isTTY` is undefined, although Node's types declare it a boolean
  if (stream) return stream.isTTY ?? false;
  return isTTY(process.stdout) && isTTY(process.stdin) && isTTY(process.stderr);
}

/** Print a value to stdout as JSON, indented by 2 spaces. */
export function printJson(value: unknown) {
  console.log(JSON.stringify(value, undefined, 2 /* space */));
}
