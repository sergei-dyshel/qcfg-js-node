import { assertNull } from "@sergei-dyshel/typescript/error";
import { Console } from "node:console";
import type { FileHandle } from "node:fs/promises";
import type { InspectOptions } from "node:util";
import { AsyncContext } from "../async-context";
import { LineBufferedWritable } from "../stream";

export interface LogAppender {
  append: (logLine: string, args?: unknown[]) => void;
}

export class ConsoleAppender implements LogAppender {
  console: Console;
  out?: NodeJS.WritableStream;

  constructor(
    readonly options?: {
      /**
       * Use default global console object, otherwise create a new console
       *
       * NOTE: need to use that for proper object dumps to DevTools console
       */
      default?: boolean;

      /**
       * Options for `util.inspect` to be passed to console constructor.
       */
      inspectOptions?: InspectOptions;

      /**
       * Allow writing to stdout, otherwise will use stderr for all logging. Only used when
       * `default` is false.
       */
      allowStdout?: boolean;

      /**
       * If defined - pass to {@link Console} constructor. Otherwise determine automatically based on
       * whether stdout/stderr are TTY.
       */
      colorMode?: boolean;

      /**
       * Custom stream for output
       */
      out?: NodeJS.WritableStream;

      /**
       * Filename for output
       */
      filehandle?: FileHandle;
    },
  ) {
    if (options?.default) {
      this.console = console;
      assertNull(options.inspectOptions, "inspectOptions can not be used with default console");
    } else {
      if (options?.filehandle) {
        this.out = new LineBufferedWritable(options.filehandle, { forceEndingEOL: true });
      } else {
        this.out = options?.out;
      }
      // Just passing `auto` to Console constructor may not work as underlying stdout/stderr streams
      // may be overriden by AsyncContext;
      // if `out` is given we consider it a fail by default
      const colorMode =
        (options?.colorMode ?? this.out)
          ? false
          : (options?.allowStdout ? process.stdout : process.stderr).isTTY;

      this.console = new Console({
        stdout: this.out ?? (options?.allowStdout ? AsyncContext.stdout : AsyncContext.stderr),
        stderr: this.out ?? AsyncContext.stderr,
        colorMode: colorMode,
        inspectOptions: options?.inspectOptions,
      });
    }
  }
  append(logLine: string, args?: unknown[]) {
    args = args ?? [];
    this.console.log(logLine, ...args);
  }
}
