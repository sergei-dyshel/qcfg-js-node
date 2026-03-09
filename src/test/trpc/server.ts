import { zod } from "@sergei-dyshel/typescript/zod";
import { initTRPC } from "@trpc/server";
import { createHTTPServer } from "@trpc/server/adapters/standalone";
import { PORT } from "./common";

/**
 * Initialization of tRPC backend Should be done only once per backend!
 */
const t = initTRPC.create();

const middleware = t.middleware(async ({ path, input, next }) => {
  console.log(`Received request ${path}: `, input);
  const result = await next();

  if (result.ok) {
    console.log(`Response ${path}: `, result.data);
  } else {
    console.log(`Request ${path} failed: `, result.error.cause);
  }
  return result;
});

const procedure = t.procedure.use(middleware);

class CustomError extends Error {}

/**
 * Export reusable router and procedure helpers that can be used throughout the router
 */
const appRouter = t.router({
  query: procedure.query(() => {
    throw new CustomError("Error occured");
    return { state: "listening", port: PORT };
  }),
  mutate: procedure
    .input(
      zod.object({
        key: zod.string(),
        value: zod.string(),
      }),
    )
    .mutation((input) => {
      console.log(input);
      return { status: "ok" };
    }),
});

// Export type router type signature,
// NOT the router itself.
export type AppRouter = typeof appRouter;

const server = createHTTPServer({
  router: appRouter,
});

server.listen(PORT);
console.log(`server listening on ${PORT}`);
