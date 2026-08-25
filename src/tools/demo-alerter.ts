import { assert } from "@sergei-dyshel/typescript/error";
import { MacOS } from "../lib/macos-ns";

async function main() {
  const options: MacOS.Alerter.SimpleMessageOptions = {
    title: "Alerter demo test",
    subtitle: "Follow instructions",
  };

  console.log("\nThis is demo test for alerter. Follow instructions.");

  console.log("\nSending noficiation with short timeout, do not click it");
  let clicked = await MacOS.Alerter.simpleMessage("Timeout test", { timeout: 1 });
  assert(!clicked);

  console.log("\nNow dismiss this notification");
  clicked = await MacOS.Alerter.simpleMessage("Dismiss me", options);
  assert(!clicked);

  console.log("\nNow click this notification");
  clicked = await MacOS.Alerter.simpleMessage("Click me", options);
  assert(clicked);

  console.log("\nNow click OK button");
  clicked = await MacOS.Alerter.simpleMessage("Click OK", {
    action: "OK",
  });
  assert(clicked);

  console.log("\nAll test passed!");
}

await main();
