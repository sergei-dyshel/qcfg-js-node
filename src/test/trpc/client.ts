import { createTRPCClient, httpLink, loggerLink } from "@trpc/client";
import { PORT } from "./common";
import type { AppRouter } from "./server";
const link = httpLink({
  url: `http://localhost:${PORT}`,
});

//     👆 **type-only** import

// Pass AppRouter as generic here. 👇 This lets the `trpc` object know
// what procedures are available on the server and their input/output types.
const trpc = createTRPCClient<AppRouter>({
  links: [
    loggerLink({
      logger: (opts) => {
        if (opts.direction === "up") {
          console.log(`sending request ${opts.path}`, opts.input);
        } else {
          if (opts.result instanceof Error)
            console.error(`request failed ${opts.path}`, opts.result.message);
          else console.log(`received response ${opts.path}`, opts.result.result.data);
        }
      },
    }),
    link,
  ],
});

const rsp = await trpc.query.query();
console.log(rsp);
