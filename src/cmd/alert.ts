/**
 * @file Command-line front end of the {@link Alert} notification library.
 *
 *   Posts a notification on the Mac from any host: shown on screen through `alerter`, forwarded over
 *   SSH when run elsewhere, and sent through Pushover when the user is idle or the Mac is out of
 *   reach. The forwarded run invokes this same command on the Mac with `--local`.
 */

import { Alert } from "../lib/alert-ns";
import { initCliConfig } from "../lib/cli";
import { optique as opt } from "../lib/optique-ns";

const cli = opt.merge(
  opt.verbose(),
  opt.object({
    title: opt.optional(
      opt.option("-t", "--title", opt.string(), {
        description: opt.message`Notification title.`,
      }),
    ),
    local: opt.option("--local", {
      description: opt.dedentMessage`
        Show the notification on this host, which must be a Mac, instead of forwarding it.
        This is what the forwarded run passes.`,
    }),
    sshHost: opt.optional(
      opt.option("--ssh-host", opt.string({ metavar: "HOST" }), {
        description: opt.dedentMessage`
          Forward the notification over SSH to this host, also when running on a Mac.
          Overrides the ${"alert.sshHost"} configuration.`,
      }),
    ),
    sshSource: opt.optional(
      opt.option("--ssh-source", opt.string({ metavar: "FILE" }), {
        description: opt.dedentMessage`
          File to source on the SSH host before running ${"alert"} there, e.g. to set up PATH.
          Overrides the ${"alert.sshSource"} configuration.`,
      }),
    ),
    message: opt.argument(opt.string({ metavar: "MESSAGE" }), {
      description: opt.message`Notification message.`,
    }),
  }),
);

async function main() {
  const options = opt.runProgram(cli, {
    brief: opt.message`Show an OS notification on the Mac, from anywhere`,
  });
  opt.configureLogging(options);

  try {
    await initCliConfig();
    const { title, local, sshHost, sshSource, verbose } = options;
    await Alert.send(options.message, { title, local, sshHost, sshSource, verbose });
  } catch (err) {
    opt.handleError(err, options);
  }
}

await main();
