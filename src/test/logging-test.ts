import {
  asInstanceOf,
  assert,
  assertDeepEqual,
  assertNotNull,
} from "@sergei-dyshel/typescript/error";
import { readFileSync } from "node:fs";
import { red, underline } from "../lib/ansi-color";
import { CallSite, getCallsite, installSourceMapSupport } from "../lib/callsites";
import { libraryLogger } from "../lib/internal";
import {
  ConsoleAppender,
  InstanceLogger,
  LogFormat,
  LogFormatter,
  type LogFormatterOptions,
  LogHandler,
  LogLevel,
  ModuleLogger,
  getLogHandlers,
  registerLogHandlers,
} from "../lib/logging";

// map error stacks the way the extensions do, and not through Node's own source map support
installSourceMapSupport();

/** Lines of this file's source, read from the original file that its call sites report. */
// the base turns a path into a URL and keeps a URL as it is
const SOURCE_LINES = readFileSync(new URL(getCallsite().file, "file://"), "utf8").split("\n");

function dateInjection() {
  // month is zero-based!
  return new Date(2020, 0, 1, 13, 30, 20, 500);
}

const DATE = "2020-01-01";
const TIME = "13:30:20";

const FILE = "logging-test.ts";
const MODULE = "qcfg-js-node.logging-test";

type LogLine = [msg?: string, ..._: unknown[]];

class MyConsoleAppender extends ConsoleAppender {
  lastAppended?: LogLine = undefined;

  override append(logLine: string, args?: unknown[]) {
    this.lastAppended = [logLine, ...(args ?? [])];
    super.append(logLine, args);
  }

  verifyAppended(f: () => unknown, line: LogLine) {
    this.lastAppended = undefined;
    f();
    assert(this.lastAppended, "Nothing was appended to log");
    assertDeepEqual(this.lastAppended, line);
  }

  /**
   * Run a function that logs and returns the line it logged from, and check the appended line.
   */
  verifyAppendedFrom(f: () => number, line: (loggedLine: number) => LogLine) {
    this.lastAppended = undefined;
    const loggedLine = f();
    assert(this.lastAppended, "Nothing was appended to log");
    assertDeepEqual(this.lastAppended, line(loggedLine));
  }

  /**
   * Run a function that logs, and check the source text at the first location in the logged line.
   */
  verifyAppendedAt(f: () => unknown, text: string) {
    this.lastAppended = undefined;
    f();
    const logLine = this.lastAppended?.[0];
    assertNotNull(logLine, "Nothing was appended to log");
    const location = /:(\d+):(\d+)/.exec(logLine);
    assertNotNull(location, "No line and column in the logged line", logLine);
    const line = Number(location[1]);
    const column = Number(location[2]);
    assertDeepEqual(SOURCE_LINES[line - 1].slice(column - 1, column - 1 + text.length), text);
  }

  verifyNotAppended(f: () => unknown) {
    this.lastAppended = undefined;
    f();
    assert(
      !this.lastAppended,
      "Something was appended to log while it shouldn't have been",
      this.lastAppended,
    );
  }
}

/**
 * Log a message and return the line of the logging call.
 */
function logFromFunction(logger: ModuleLogger, msg: string) {
  logger.debug(msg);
  return getCallsite().line - 1;
}

/** Source of log messages logged from methods. */
class LogSource {
  constructor(private readonly logger: ModuleLogger) {}

  /**
   * Log a message and return the line of the logging call.
   */
  logFromMethod(msg: string) {
    this.logger.debug(msg);
    return getCallsite().line - 1;
  }

  /**
   * Log a message and return the line of the logging call.
   */
  static logFromStaticMethod(logger: ModuleLogger, msg: string) {
    logger.debug(msg);
    return getCallsite().line - 1;
  }
}

function main() {
  let msg: string;
  const appender = new MyConsoleAppender();
  registerLogHandlers(
    new LogHandler({ formatter: { template: LogFormat.FULL }, appenders: [appender] }),
  );
  const logger = new ModuleLogger({ parent: libraryLogger, now: dateInjection });

  msg = "Verifying full log format";
  appender.verifyAppended(() => {
    logger.debug(msg);
  }, [
    `${DATE} ${TIME} DEBUG ${FILE}:${getCallsite().line - 2} ${CallSite.ANONYMOUS}() [${MODULE}] ${msg}`,
  ]);

  msg = "Testing custom prefix";
  const handler = getLogHandlers()[0] as LogHandler;
  const formatter = asInstanceOf(handler.formatter, LogFormatter);
  // the formatter takes the template from its options only when it is constructed
  const setFormat = (options: LogFormatterOptions) => {
    formatter.options = options;
    formatter.template = options.template;
  };
  setFormat({ template: ["MyLogger", LogFormat.message] });
  appender.verifyAppended(() => {
    logger.debug(msg);
  }, [`MyLogger ${msg}`]);

  msg = "Log level should be red";
  setFormat({
    template: [LogFormat.level, LogFormat.message],
    format: { level: { error: { colorizeLevel: red } } },
  });
  appender.verifyAppended(() => {
    logger.error(msg);
  }, [`${red("ERROR")} ${msg}`]);

  msg = "File should underlined and the whole line should be red";
  setFormat({
    template: [LogFormat.location, LogFormat.message],
    format: { level: { error: { colorizeLine: red } }, location: { fileColor: underline } },
  });
  appender.verifyAppended(() => {
    logger.error(msg);
  }, [red(`${underline(FILE)}:${getCallsite().line - 1} ${msg}`)]);

  msg = "Sub-module logger";
  const submodule = "submodule";
  const subModuleLogger = new ModuleLogger({ parent: logger, name: submodule });
  setFormat({
    template: [LogFormat.module, LogFormat.message],
  });
  appender.verifyAppended(() => {
    subModuleLogger.info(msg);
  }, [`[${MODULE}.${submodule}] ${msg}`]);

  appender.verifyNotAppended(() => {
    logger.level = LogLevel.INFO;
    logger.debug("This should not be logged because of logger level");
    logger.level = undefined;
  });

  appender.verifyNotAppended(() => {
    handler.level = LogLevel.INFO;
    logger.debug("This should not be logged because of handler level");
    handler.level = undefined;
  });

  msg = "Example of instance logger";
  const instance = "instance";
  const instanceLogger = new InstanceLogger(instance, { parent: logger, now: dateInjection });
  setFormat({
    template: [LogFormat.instance, LogFormat.message],
  });
  appender.verifyAppended(() => {
    instanceLogger.debug(msg);
  }, [`{${instance}} ${msg}`]);

  setFormat({ template: [LogFormat.location, LogFormat.func, LogFormat.message] });

  msg = "Logged from a named function";
  appender.verifyAppendedFrom(
    () => logFromFunction(logger, msg),
    (line) => [`${FILE}:${line} logFromFunction() ${msg}`],
  );

  msg = "Logged from a method";
  const source = new LogSource(logger);
  appender.verifyAppendedFrom(
    () => source.logFromMethod(msg),
    (line) => [`${FILE}:${line} LogSource.logFromMethod() ${msg}`],
  );

  msg = "Logged from a static method";
  appender.verifyAppendedFrom(
    () => LogSource.logFromStaticMethod(logger, msg),
    (line) => [`${FILE}:${line} LogSource.logFromStaticMethod() ${msg}`],
  );

  msg = "Logged line and column point at the logging call in the source";
  setFormat({ template: [LogFormat.location], format: { location: { showColumn: true } } });
  appender.verifyAppendedAt(() => logger.debug(msg), "debug(msg)");

  msg = "Logged line and column point at a logging call inside a lambda";
  appender.verifyAppendedAt(() => [msg].forEach((m) => logger.debug(m)), "debug(m)");

  setFormat({ template: [LogFormat.message] });

  msg = "The stack of a logged error starts where the error was created";
  appender.verifyAppendedAt(() => logger.logError(new Error(msg)), "new Error(msg)");

  const error = new Error("Some error");
  const cause = new Error("Cause of the error");
  error.cause = cause;
  // the cause is logged last, after the error
  appender.verifyAppendedAt(() => logger.logError(error), 'new Error("Cause of the error")');
}

main();
