export async function readClipboard() {
  const clipboardy = (await import("clipboardy")).default;
  return clipboardy.read();
}

export async function writeClipboard(text: string) {
  const clipboardy = (await import("clipboardy")).default;
  return clipboardy.write(text);
}
