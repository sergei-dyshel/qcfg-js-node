export function isTTY() {
  /**
   * If any of the streams redirected, we may be not running in terminal, so avoid interactivity.
   */
  return process.stdout.isTTY && process.stdin.isTTY && process.stderr.isTTY;
}
