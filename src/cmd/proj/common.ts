import { zod } from "@sergei-dyshel/typescript/zod";
import * as Config from "../../lib/config";

export const projConfigSpec = Config.section({
  proj: Config.section({
    gui: Config.property({
      schema: zod.union([zod.string(), zod.array(zod.string())]),
      description: "path to GUI tool to use",
    }),
  }),
});
