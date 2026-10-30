/** Check whether the process may prompt the user: stdin, stdout and stderr are all a terminal. */
export function isTTY() {
  return process.stdout.isTTY && process.stdin.isTTY && process.stderr.isTTY;
}
