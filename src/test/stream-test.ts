import { Console } from "node:console";
import { open } from "node:fs/promises";
import { LineBufferedWritable } from "../lib/stream";

async function main() {
  const stream = new LineBufferedWritable(await open(".temp.file", "w"), { forceEndingEOL: true });
  const console = new Console(stream, undefined);
  console.info("Hello");
  console.info("World");
  console.info("unfinished");
}

await main();
