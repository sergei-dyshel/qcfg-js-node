/**
 * @file Command-line tool for working with JSON-with-comments (JSONC) documents.
 *
 *   Wraps the jsonc-parser functionality exposed through the {@link JsoncEditor} wrapper: parsing to
 *   plain JSON, formatting, comment stripping, and getting/setting/deleting values at a JSON path.
 */

import { JsoncEditor, type jsoncParser } from "@sergei-dyshel/typescript";
import { check, LoggableError } from "@sergei-dyshel/typescript/error";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { text } from "node:stream/consumers";
import { exists } from "../lib/filesystem";
import { RootLogger } from "../lib/logging";
import { optique as opt } from "../lib/optique-ns";

const logger = RootLogger.get();

/** Document to start from when the input file does not exist and `--create` is given. */
const EMPTY_DOCUMENT = "{}";

/** Common parsing-related options */
const parseOptions = opt.object({
  /** Parse-error tolerance, shared by all commands. */
  allowErrors: opt.option("-a", "--allow-errors", {
    description: opt.dedentMessage`
      Tolerate JSONC parse errors instead of aborting (errors are still logged)`,
  }),
});

// existence is checked when reading, so that `set --create` can start from an empty document
const inputOption = opt.option("-i", "--input", opt.path({ metavar: "FILE" }), {
  description: opt.message`Input file. If not given, read from stdin.`,
});

/** Shared by all commands: input source and parse-error tolerance. */
const optionalInputOption = opt.merge(
  opt.object({
    input: opt.optional(inputOption),
  }),
);

/** Shared by commands that print plain JSON: optional output file. */
const outputOptions = opt.object({
  output: opt.optional(
    opt.option("-o", "--output", opt.path({ metavar: "FILE" }), {
      description: opt.dedentMessage`
        Output file.
        If not given, print to stdout.
        Mutually exclusive with --inplace.`,
    }),
  ),
});

/** Shared by commands that rewrite the document (i.e. output JSONC). */
const rewriteOptions = opt.withDefault(
  opt.or(
    opt.merge(optionalInputOption, outputOptions, opt.object({ inplace: opt.constant(false) })),
    opt.object({
      input: inputOption,
      inplace: opt.flag("-w", "--inplace", {
        description: opt.message`Modify the input file in place (requires --input)`,
      }),
    }),
  ),
  // an `or` branch built only of optional options does not match an empty command line, so reading
  // stdin and writing stdout (no option from either branch given) needs an explicit default
  { input: undefined, output: undefined, inplace: false as const },
);

const pathArgument = opt.argument(opt.string({ metavar: "PATH" }), {
  description: opt.dedentMessage`
    Path of the value in the JSON document, split into segments by the path separator.
    Digit-only segments address array indices, so purely numeric object keys are not addressable.
    The document root is not addressable.`,
});

const pathSepOption = opt.withDefault(
  opt.option("-p", "--path-sep", opt.string({ metavar: "SEP" }), {
    description: opt.message`Separator by which the path is split into JSON path segments (default: /)`,
  }),
  "/",
);

/** Shared by commands that address a value inside the document. */
const pathOptions = opt.object({ path: pathArgument, pathSep: pathSepOption });

/**
 * Target path and new value of `set`.
 *
 * Both positionals are declared in a single object on purpose: an option declared next to an
 * argument gives that argument the next positional token, so splitting PATH and VALUE across merged
 * objects makes `set -s PATH VALUE` bind them in reverse (see `docs/optique.md`).
 *
 * See: https://github.com/dahlia/optique/issues/895
 */
const setPathAndValueOptions = opt.object({
  path: pathArgument,
  pathSep: pathSepOption,
  value: opt.argument(opt.string({ metavar: "VALUE" }), {
    description: opt.dedentMessage`
      New value, parsed as JSON unless --string is given.
      Missing objects and array items along the path are created, but a path can not be routed
      through an existing scalar value (for example setting "a/b" in {"a": 1} fails).`,
  }),
  string: opt.option("-s", "--string", {
    description: opt.message`Treat the value as a plain string instead of parsing it as JSON`,
  }),
});

/** Shared by commands that indent their output. */
const formatOptions = opt.object({
  spaces: opt.optional(
    opt.option("--spaces", opt.integer({ min: 0 }), {
      description: opt.dedentMessage`
        Width in spaces of one indentation level.
        When omitted, plain JSON is printed on a single line
        and JSONC is formatted with default options.`,
    }),
  ),
});

/** Shared by commands that create missing path segments unless told otherwise. */
const existingOption = opt.object({
  existing: opt.option("-e", "--existing", {
    description: opt.message`Require the path to already exist in the JSON`,
  }),
});

/** Shared by all commands: never touch files on disk. */
const dryRunOption = opt.object({
  dryRun: opt.option("-n", "--dry-run", {
    description: opt.dedentMessage`
      Do not write any file, print the result to stdout instead.
      Applies to both --output and --inplace.`,
  }),
});

/** Used by commands that can start from an empty document. */
const createOption = opt.object({
  create: opt.option("-c", "--create", {
    description: opt.dedentMessage`
      Start from an empty JSON object when the input file does not exist,
      instead of failing.
      An existing file that does not parse is still an error.`,
  }),
});

const parseCmd = opt.command(
  "parse",
  opt.merge(
    opt.object({ action: opt.constant("parse") }),
    optionalInputOption,
    parseOptions,
    outputOptions,
    formatOptions,
  ),
  {
    brief: opt.message`Parse JSONC and dump the resulting plain JSON`,
  },
);

const formatCmd = opt.command(
  "format",
  opt.merge(
    opt.object({ action: opt.constant("format") }),
    parseOptions,
    rewriteOptions,
    formatOptions,
  ),
  {
    brief: opt.message`Format the JSONC document`,
    description: opt.message`Reformat the whole document, preserving comments.`,
  },
);

const stripCmd = opt.command(
  "strip",
  opt.merge(opt.object({ action: opt.constant("strip") }), parseOptions, rewriteOptions),
  {
    brief: opt.message`Strip comments from the JSONC document`,
    description: opt.dedentMessage`
      Remove all comments, preserving the original layout.
      Trailing commas are kept as is, so the output is not guaranteed to be valid plain JSON.`,
  },
);

const getCmd = opt.command(
  "get",
  opt.merge(
    opt.object({ action: opt.constant("get") }),
    pathOptions,
    parseOptions,
    optionalInputOption,
    outputOptions,
    formatOptions,
  ),
  {
    brief: opt.message`Print the value at the given path as plain JSON`,
    description: opt.dedentMessage`
      Print the value at the given path as plain JSON.
      Fails when the path does not exist in the document.`,
  },
);

const setCmd = opt.command(
  "set",
  opt.merge(
    opt.object({ action: opt.constant("set") }),
    setPathAndValueOptions,
    parseOptions,
    rewriteOptions,
    formatOptions,
    existingOption,
    createOption,
  ),
  {
    brief: opt.message`Set the value at the given path`,
    description: opt.dedentMessage`
      Set the value at the given path.
      Missing objects and array items along the path are created unless --existing is given, but a
      path can not be routed through an existing scalar value
      (for example setting "a/b" in {"a": 1} fails).`,
  },
);

const deleteCmd = opt.command(
  "delete",
  opt.merge(
    opt.object({ action: opt.constant("delete") }),
    parseOptions,
    pathOptions,
    rewriteOptions,
    existingOption,
  ),
  {
    brief: opt.message`Delete the value at the given path`,
    description: opt.dedentMessage`
      Delete the value at the given path.
      Without --existing a non-existing path is a no-op
      and the document is passed through unchanged.`,
  },
);

const cli = opt.merge(
  opt.verbose,
  dryRunOption,
  opt.object("Commands", {
    command: opt.or(parseCmd, formatCmd, stripCmd, getCmd, setCmd, deleteCmd),
  }),
);

type Options = opt.InferValue<typeof cli>;
type RewriteOptions = opt.InferValue<typeof rewriteOptions>;
type FormatOptions = opt.InferValue<typeof formatOptions>;

const prog: opt.Program<"sync", Options> = {
  parser: cli,
  metadata: {
    name: basename(process.argv[1]),
    version: "1.0.0",
    brief: opt.message`Command-line tool for JSON with comments (JSONC)`,
  },
};

async function main() {
  const options = opt.run(prog, {
    help: "option",
    version: prog.metadata.version,
    colors: false,
    aboveError: "usage",
    /** Completion exposed only as a hidden `--completion` option, which `shcomp` invokes. */
    completion: { option: { names: ["--completion"], hidden: true } },
  });
  opt.configureLogging(options);
  logger.debug("Input", options);

  try {
    await runCommand(options);
  } catch (err) {
    // show bare message for expected errors, full details only when very verbose
    const hideVerbose = options.verbose < 2;
    logger.logError(err, {
      hideName: hideVerbose,
      hideStack: hideVerbose,
      showData: !hideVerbose,
    });
    process.exitCode = 1;
  }
}

// PRIVATE

async function runCommand(options: Options) {
  const command = options.command;
  const create = command.action === "set" && command.create;
  const editor = new JsoncEditor(await readInput(command.input, create), {
    allowTrailingComma: true,
    allowErrors: command.allowErrors,
  });
  // parse up-front so that every command validates its input, even ones not needing the value
  const json = editor.parse();
  logParseErrors(editor);

  switch (command.action) {
    case "parse":
      await writeResult(
        JSON.stringify(json, undefined, command.spaces),
        command.output,
        options.dryRun,
      );
      return;
    case "format":
      editor.format(toFormattingOptions(command));
      await writeResult(editor.text, resolveOutputFile(command), options.dryRun);
      return;
    case "strip":
      editor.strip();
      await writeResult(editor.text, resolveOutputFile(command), options.dryRun);
      return;
    case "get": {
      const value = editor.getValue(parseJsonPath(command.path, command.pathSep));
      await writeResult(
        JSON.stringify(value, undefined, command.spaces),
        command.output,
        options.dryRun,
      );
      return;
    }
    case "set": {
      const path = parseJsonPath(command.path, command.pathSep);
      checkPathExists(editor, path, command);
      editor.options.formattingOptions = toFormattingOptions(command);
      logger.info(`Setting ${path} to ${command.value}`);
      editor.modify(path, parseValue(command.value, command.string));
      await writeResult(editor.text, resolveOutputFile(command), options.dryRun);
      return;
    }
    case "delete": {
      const path = parseJsonPath(command.path, command.pathSep);
      checkPathExists(editor, path, command);
      editor.modify(path, undefined /* value */);
      await writeResult(editor.text, resolveOutputFile(command), options.dryRun);
      return;
    }
  }
}

/**
 * Read input text from the given file, or from stdin when no file is given.
 *
 * A missing file is an error unless the command allows creating the document from scratch.
 */
async function readInput(file: string | undefined, create: boolean) {
  if (file === undefined) return text(process.stdin);
  if (await exists(file)) return readFile(file, "utf-8");
  check(create, `Input file does not exist: ${file}`);
  return EMPTY_DOCUMENT;
}

/** Log parse errors tolerated because of `--allow-errors`. */
function logParseErrors(editor: JsoncEditor) {
  for (const error of editor.errors) logger.warn(JsoncEditor.stringifyParseError(error));
}

/**
 * Verify that the path exists in the document when `--existing` was given.
 */
function checkPathExists(
  editor: JsoncEditor,
  path: jsoncParser.JSONPath,
  command: { existing: boolean; path: string },
) {
  if (command.existing)
    check(
      editor.getNode(path) !== undefined,
      `Path "${command.path}" does not exist in the document`,
    );
}

/** Split a path string into JSON path segments, converting digit-only segments to array indices. */
function parseJsonPath(path: string, sep: string): jsoncParser.JSONPath {
  return path.split(sep).map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment));
}

/** Convert format options into JSONC formatting options (default options when omitted). */
function toFormattingOptions(options: FormatOptions): jsoncParser.FormattingOptions {
  return options.spaces === undefined ? {} : { tabSize: options.spaces, insertSpaces: true };
}

/**
 * Resolve the file to write the modified document to, `undefined` meaning stdout.
 */
function resolveOutputFile(options: RewriteOptions) {
  return options.inplace ? options.input : options.output;
}

/**
 * Parse the new value for `set`, as JSON by default or as a plain string with `--string`.
 */
function parseValue(value: string, asString: boolean): unknown {
  if (asString) return value;
  try {
    return JSON.parse(value) as unknown;
  } catch (err) {
    throw new ParseError(value, err);
  }
}

/**
 * Write the result to the given file, or to stdout (with trailing newline) when no file is given.
 *
 * On a dry run nothing is written to disk and the result goes to stdout instead.
 */
async function writeResult(content: string, file: string | undefined, dryRun: boolean) {
  if (file !== undefined && dryRun) logger.warn(`Dry run: not writing to ${file}`);
  if (file === undefined || dryRun) {
    process.stdout.write(content.endsWith("\n") ? content : content + "\n");
  } else {
    await writeFile(file, content);
  }
}

/** Thrown when the value given to `set` is not valid JSON. */
class ParseError extends LoggableError {
  constructor(value: string, cause: unknown) {
    super("Value is not valid JSON, use --string to treat it as a plain string", {
      cause,
      data: [value],
    });
  }
}

await main();
