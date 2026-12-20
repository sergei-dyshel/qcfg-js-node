import { createWriteStream } from "node:fs";
import { generateConfigJsonSchema, generateCurrentConfig, type Section } from "./config";
import { Yargs } from "./yargs-ns";

/**
 * Run a CLI that generates the JSON schema of the config spec or dumps the current configuration.
 */
export async function runConfigTool(spec: Section, initFn: () => Promise<void>) {
  const yargs = Yargs.create()
    .command(
      "schema",
      "Generate JSON schema",
      (yargs) =>
        yargs.options({
          output: {
            type: "string",
            alias: "o",
            desc: "Output file path (default: stdout)",
          },
        }),
      (args) => {
        const jsonSchema = generateConfigJsonSchema(spec);
        const str = JSON.stringify(jsonSchema, undefined, 2 /* space */);
        const out = args.output ? createWriteStream(args.output, { flush: true }) : process.stdout;
        out.write(str);
      },
    )
    .command("dump", "Dump current configuration", async () => {
      await initFn();
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const config = generateCurrentConfig(spec);
      const str = JSON.stringify(config, undefined, 2 /* space */);
      process.stdout.write(str);
    });

  return yargs.parseAsync();
}
