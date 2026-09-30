import { abortSignalContext, OnTerminate } from "../lib";
import { waitWithSpinner } from "../lib/terminal/spinner";

async function loop() {
  for (let i = 0; i < 10; i++) {
    await abortSignalContext.setTimeoutPromise(3000);
    console.log(`Step ${i + 1}`);
  }
}

async function main() {
  OnTerminate.install();
  await waitWithSpinner(loop(), "Loading unicorns", { gracetimeMs: 1000 });
}

await main();
