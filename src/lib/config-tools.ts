import {
  configPath,
  generateConfigJsonSchema,
  generateCurrentConfig,
  isConfigProviderSet,
  type Section,
  section,
  setConfigProvider,
} from "./config";
import { rsyncConfigSpec } from "./rsync";
import { sygConfigSpec } from "./syg";
import { tempDirectoryConfigSpec } from "./tempDirectory";
import { viewerConfigSpec } from "./viewer";
import { Yargs } from "./yargs-ns";

export const allConfigSpec = section({
  ...tempDirectoryConfigSpec,
  ...viewerConfigSpec,
  ...rsyncConfigSpec,
  ...sygConfigSpec,
});

export async function initCliConfig() {
  if (isConfigProviderSet()) return;
  setConfigProvider(await configPath(process.env["QCFG_JS_CONFIG_PATH"]));
}

export async function runConfigTool(spec: Section, initFn: () => Thenable<void>) {
  const yargs = Yargs.create()
    .command("schema", "Generate JSON schema", () => {
      const jsonSchema = generateConfigJsonSchema(spec);
      const str = JSON.stringify(jsonSchema, undefined, 2 /* space */);
      process.stdout.write(str);
    })
    .command("dump", "Dump current configuration", async () => {
      await initFn();
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const config = generateCurrentConfig(spec);
      const str = JSON.stringify(config, undefined, 2 /* space */);
      process.stdout.write(str);
    });

  return yargs.parseAsync();
}
