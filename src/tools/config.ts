import { agentHookConfigSpec } from "../cmd/agent-hook/common";
import { Alert } from "../lib/alert-ns";
import { initCliConfig } from "../lib/cli";
import { section } from "../lib/config";
import { runConfigTool } from "../lib/config-tools";
import { projConfigSpec } from "../lib/proj";
import { Pushover } from "../lib/pushover-ns";
import { rsyncConfigSpec } from "../lib/rsync";
import { sygConfigSpec } from "../lib/syg";
import { tempDirectoryConfigSpec } from "../lib/temp-directory";
import { viewerConfigSpec } from "../lib/viewer";

const allConfigSpec = section({
  ...tempDirectoryConfigSpec,
  ...viewerConfigSpec,
  ...Pushover.configSpec,
  ...rsyncConfigSpec,
  ...sygConfigSpec,
  ...projConfigSpec,
  ...agentHookConfigSpec,
  ...Alert.configSpec,
});

void runConfigTool(allConfigSpec, initCliConfig);
