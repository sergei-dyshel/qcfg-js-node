import { initCliConfig } from "../lib/cli";
import { Pushover } from "../lib/pushover-ns";

await initCliConfig();

const response = await Pushover.sendMessage("Test message from qcfg-js-node", {
  title: "qcfg-js-node Pushover test",
  sound: "none",
  priority: 2,
});

console.log(JSON.stringify(response, undefined, 2 /* space */));
