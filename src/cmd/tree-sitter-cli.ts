/**
 * @file Command-line tool for parsing source files with the tree-sitter language pack.
 *
 *   Prints the syntax tree or the extracted file intelligence of a file, detects the language of a
 *   file from its name and manages the cache of downloaded languages.
 */

import { checkNotNull } from "@sergei-dyshel/typescript/error";
import { readFile } from "node:fs/promises";
import { optique as opt } from "../lib/optique-ns";
import {
  cacheDir,
  cleanCache,
  detectLanguageFromPath,
  download,
  downloadAll,
  downloadedLanguages,
  Language,
  manifestLanguages,
  namedChildren,
  processSource,
  type Node,
  type ProcessConfig,
} from "../lib/tree-sitter";

/** Shared by the commands that parse a source file: the file, its language and the parse timeout. */
const sourceOptions = opt.object({
  file: opt.argument(opt.path({ metavar: "FILE", mustExist: true }), {
    description: opt.message`Source file to parse.`,
  }),
  language: opt.optional(
    opt.option("-l", "--language", opt.string({ metavar: "LANG" }), {
      description: opt.dedentMessage`
        Language to parse with.
        If not given, it is detected from the file name.`,
    }),
  ),
  timeout: opt.optional(
    opt.option("-t", "--timeout", opt.integer({ min: 1, metavar: "MS" }), {
      description: opt.message`Fail when parsing takes longer than this many milliseconds.`,
    }),
  ),
});

const parseCmd = opt.command(
  "parse",
  opt.merge(
    opt.object({
      action: opt.constant("parse"),
      format: opt.withDefault(
        opt.option("-f", "--format", opt.choice(["json", "sexp"], { metavar: "FORMAT" }), {
          description: opt.dedentMessage`
            Output format: a JSON tree of named nodes with their flags and positions,
            or the S-expression of the whole tree.`,
        }),
        "json",
      ),
    }),
    sourceOptions,
  ),
  {
    brief: opt.message`Print the syntax tree of a source file`,
    description: opt.dedentMessage`
      Print the syntax tree of a source file.
      Positions are rows and columns counted from zero, with columns in UTF-8 bytes.
      A language not used before is downloaded first.`,
  },
);

const processCmd = opt.command(
  "process",
  opt.merge(
    opt.object({
      action: opt.constant("process"),
      all: opt.option("-a", "--all", {
        description: opt.message`Enable every extraction.`,
      }),
      structure: opt.option("--structure", {
        description: opt.message`Extract structural items such as functions and classes.`,
      }),
      imports: opt.option("--imports", {
        description: opt.message`Extract import statements.`,
      }),
      exports: opt.option("--exports", {
        description: opt.message`Extract export statements.`,
      }),
      comments: opt.option("--comments", {
        description: opt.message`Extract comments.`,
      }),
      docstrings: opt.option("--docstrings", {
        description: opt.message`Extract docstrings.`,
      }),
      symbols: opt.option("--symbols", {
        description: opt.message`Extract symbol definitions.`,
      }),
      diagnostics: opt.option("--diagnostics", {
        description: opt.message`Include the parse diagnostics: syntax errors and missing nodes.`,
      }),
      data: opt.option("--data", {
        description: opt.dedentMessage`
          Extract the key/value tree of a data-format file such as JSON or YAML.`,
      }),
    }),
    sourceOptions,
  ),
  {
    brief: opt.message`Extract file intelligence from a source file`,
    description: opt.dedentMessage`
      Print the metrics of a source file as JSON, with the extractions the flags enable.
      Without a flag only the metrics are computed.`,
  },
);

const languagesCmd = opt.command(
  "languages",
  opt.object({
    action: opt.constant("languages"),
    downloaded: opt.option("-d", "--downloaded", {
      description: opt.message`List only the languages already downloaded into the cache.`,
    }),
  }),
  {
    brief: opt.message`List the available languages`,
    description: opt.dedentMessage`
      List the available languages.
      Without ${"--downloaded"}, the list is fetched from the network the first time.`,
  },
);

const detectCmd = opt.command(
  "detect",
  opt.object({
    action: opt.constant("detect"),
    file: opt.argument(opt.path({ metavar: "FILE" }), {
      description: opt.message`File name to detect the language of, the file need not exist.`,
    }),
  }),
  {
    brief: opt.message`Print the language detected from a file name`,
    description: opt.dedentMessage`
      Print the language detected from the extension of a file name.
      Fails when no language matches.`,
  },
);

const downloadCmd = opt.command(
  "download",
  opt.merge(
    opt.object({ action: opt.constant("download") }),
    opt.or(
      opt.object({
        all: opt.flag("-a", "--all", {
          description: opt.message`Download all languages.`,
        }),
        languages: opt.constant(undefined),
      }),
      opt.object({
        all: opt.constant(false),
        languages: opt.multiple(
          opt.argument(opt.string({ metavar: "LANG" }), {
            description: opt.message`Language to download.`,
          }),
          { min: 1 },
        ),
      }),
    ),
  ),
  {
    brief: opt.message`Download languages into the cache`,
    description: opt.dedentMessage`
      Download languages into the cache, so that parsing with them does not wait for the download.
      Prints the number of languages in the cache afterwards.`,
  },
);

const cacheCmd = opt.command(
  "cache",
  opt.object({
    action: opt.constant("cache"),
    clean: opt.option("--clean", {
      description: opt.message`Delete the downloaded languages instead of printing the directory.`,
    }),
  }),
  { brief: opt.message`Print the directory of the language cache` },
);

const cli = opt.merge(
  opt.verbose(),
  opt.group(
    "Commands",
    opt.or(parseCmd, processCmd, languagesCmd, detectCmd, downloadCmd, cacheCmd),
  ),
);

type Options = opt.InferValue<typeof cli>;

async function main() {
  const options = opt.runProgram(
    cli,
    { brief: opt.message`Parse source files with the tree-sitter language pack` },
    { showDefault: true, showChoices: true },
  );
  opt.configureLogging(options);

  try {
    await runCommand(options);
  } catch (err) {
    opt.handleError(err, options);
  }
}

// PRIVATE

async function runCommand(options: Options) {
  switch (options.action) {
    case "parse": {
      const language = Language.get(languageOf(options));
      language.load();
      const tree = language.parse(await readFile(options.file, "utf-8"), {
        timeoutMillis: options.timeout,
      });
      const root = tree.rootNode();
      printLine(
        options.format === "json" ? JSON.stringify(nodeToJson(root), undefined, 2) : root.toSexp(),
      );
      return;
    }
    case "process": {
      const config: ProcessConfig = {
        language: languageOf(options),
        // an absent flag is false, which turns off the extractions the pack enables by default
        structure: options.all || options.structure,
        imports: options.all || options.imports,
        exports: options.all || options.exports,
        comments: options.all || options.comments,
        docstrings: options.all || options.docstrings,
        symbols: options.all || options.symbols,
        diagnostics: options.all || options.diagnostics,
        dataExtraction: options.all || options.data,
        parseTimeoutMs: options.timeout,
      };
      const result = processSource(await readFile(options.file, "utf-8"), config);
      // a disabled extraction is an empty array in the result, so print only the enabled ones
      const output: Record<string, unknown> = {
        language: result.language,
        metrics: result.metrics,
      };
      for (const name of [
        "structure",
        "imports",
        "exports",
        "comments",
        "docstrings",
        "symbols",
        "diagnostics",
      ] as const)
        if (config[name]) output[name] = result[name];
      if (config.dataExtraction) output["data"] = result.data;
      printLine(JSON.stringify(output, undefined, 2));
      return;
    }
    case "languages":
      for (const name of options.downloaded ? downloadedLanguages() : manifestLanguages())
        printLine(name);
      return;
    case "detect": {
      const name = detectLanguageFromPath(options.file);
      checkNotNull(name, `No language matches ${options.file}`);
      printLine(name);
      return;
    }
    case "download":
      if (options.all) downloadAll();
      else download([...options.languages]);
      printLine(`${downloadedLanguages().length} languages in the cache`);
      return;
    case "cache":
      if (options.clean) cleanCache();
      else printLine(cacheDir());
      return;
  }
}

/**
 * Language of the source file: the one given with the language option, or detected from the name.
 */
function languageOf(options: { file: string; language: string | undefined }): string {
  const name = options.language ?? detectLanguageFromPath(options.file);
  checkNotNull(name, `Can not detect the language of ${options.file}, give it with --language`);
  return name;
}

/**
 * Convert the node and its named descendants into plain objects for printing as JSON.
 *
 * Each object holds the node's kind, its range in rows and byte columns, its named children and,
 * when any holds for it, the flags among `error`, `missing` and `extra`.
 */
function nodeToJson(node: Node): Record<string, unknown> {
  const start = node.startPosition();
  const end = node.endPosition();
  const flags: string[] = [];
  if (node.isError()) flags.push("error");
  if (node.isMissing()) flags.push("missing");
  if (node.isExtra()) flags.push("extra");
  return {
    type: node.kind(),
    ...(flags.length > 0 ? { flags } : {}),
    range: `[${start.row}, ${start.column}] - [${end.row}, ${end.column}]`,
    children: namedChildren(node).map((child) => nodeToJson(child)),
  };
}

/** Write the text to stdout, followed by a newline. */
function printLine(text: string) {
  process.stdout.write(text + "\n");
}

await main();
