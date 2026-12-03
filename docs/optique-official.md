# Optique knowledge base

Optique is a type-safe combinatorial CLI parser for TypeScript, inspired by Haskell's optparse-applicative and Zod. Instead of describing a CLI with configuration objects, you _build_ it from small, composable functions called parser combinators, and TypeScript automatically infers the exact type of the parsed result.

This document is a single-file knowledge base for writing CLIs with Optique. It was assembled from the official documentation and covers basic usage (tutorial), every combinator and value parser, runners and execution, shell completion, man pages, Markdown command references, command discovery, advanced extension points, testing, a cookbook of practical recipes, and common pitfalls. Dedicated guides for integration packages (Zod, Valibot, Temporal, Git, Clack, Inquirer, LogTape, Standard Schema) and installation/comparison pages are not included; where the original text linked to them, the link was flattened to plain text.

### How to read the examples

Code examples come from documentation pages that type-check every block with Twoslash. Some examples therefore begin with fixture setup (imports and `declare` statements) that the original page kept hidden; it is real, compilable code needed for the example to type-check.

### Maintaining this document

This file is derived from the pages in the Optique repository's _docs/_ directory. When the official documentation changes, rebuild the affected chapters by repeating the process below rather than editing prose here by hand, so the whole document stays consistent.

_Read the source pages in full, in this order._ Each page becomes one top-level chapter, keeping its own title, and the chapters appear in this sequence: _tutorial.md_; then _concepts/primitives.md_, _concepts/valueparsers.md_, _concepts/modifiers.md_, _concepts/constructs.md_, _concepts/dependencies.md_, _concepts/derived-defaults.md_, _concepts/completion.md_, _concepts/man.md_, _concepts/markdown-reference.md_, _concepts/discover.md_, _concepts/messages.md_, _concepts/runners.md_, _concepts/extend.md_, _concepts/testing.md_; then _cookbook.md_, and _pitfalls.md_ last. The order runs from learning material through reference material to recipes and gotchas.

_Leave out the pages that are not needed in order to write a CLI._ That means _index.md_ (the landing page), _install.md_, _why.md_, _changelog.md_, _compare/_ (framework comparisons), and _integrations/_ (the per-package integration guides). A new page under _concepts/_ belongs in the chapter list above; a new page under _integrations/_ does not, unless that entire group is folded in later.

_Strip everything that is not plain Markdown._ Remove the YAML frontmatter at the top of each page, HTML comments such as the `cSpell` directives, images, and VitePress-specific syntax: the `:::` container markers, and any `::: code-group` block whose body is a package-installation command (`npm add`, `deno add`, and so on) together with the _Installation_ heading that introduced it. Also drop sections whose entire body was a pointer to an excluded page — in _concepts/valueparsers.md_ those were the Git, Temporal, Standard Schema, Zod, and Valibot integration stubs. The result should be readable as ordinary Markdown with no tooling.

_Turn internal links into in-file anchors._ A link to an included page becomes an anchor within this document: keep an explicit `#fragment` as it is, and otherwise point at the target chapter's own heading anchor. A link to an excluded page collapses to its plain link text, leaving no dead relative paths. Reference-style definitions that point at external URLs stay as they are. A couple of anchors are already stale upstream, so verify them rather than trusting them — `runners.md#program-interface`, for instance, has to be remapped to the heading that actually exists.

_Normalize the code blocks._ Convert the four-tilde fences the docs use into standard triple-backtick fences, rename the `typescript` language tag to `ts`, and drop the `twoslash` flag along with code-group tab labels such as `[Bash]`; a block that itself contains a triple-backtick fence needs four backticks around it. Then remove the notation that existed only for Twoslash's interactive type display: the `// ---cut-before---` and `// ---cut-after---` separators, `// ^?` type-query markers together with the blank lines reserved beneath them, trailing `// [!code highlight]` tags, and the `// @errors`, `// @noErrors`, and `// @filename` directives. Where a `// ^?` marker separated two statements, leave one blank line in its place; where it sat inside an expression, leave none. Copy the code itself verbatim otherwise — do not reformat, simplify, or modernize it. Blocks tagged `ansi` are captured terminal output, so strip their escape sequences and retag them `text`.

_Tidy the spacing._ Collapse runs of blank lines to at most one inside a code block and at most two elsewhere.

_Rebuild the table of contents_ from the chapter titles (H1) and their sections (H2), linking each entry to a GitHub-style anchor: the heading lowercased, with punctuation removed and spaces replaced by hyphens, and a numeric suffix on any duplicate.

_Check the result before finishing._ Every in-file anchor should resolve to a real heading, code fences should be balanced, and no VitePress markers, HTML, relative _.md_ links, ANSI escapes, or Twoslash tokens should survive.

### Table of contents

- [Optique tutorial: Build type-safe CLIs step by step](#optique-tutorial-build-type-safe-clis-step-by-step)
  - [How Optique works](#how-optique-works)
  - [Getting started](#getting-started)
  - [Value parsers and validation](#value-parsers-and-validation)
  - [Building subcommands](#building-subcommands)
  - [Modularization and reusability](#modularization-and-reusability)
  - [Production CLI applications](#production-cli-applications)
  - [Integrating external data sources](#integrating-external-data-sources)
  - [Testing your CLI](#testing-your-cli)
  - [Next steps](#next-steps)
- [Primitive parsers](#primitive-parsers)
  - [constant() parser](#constant-parser)
  - [fail() parser](#fail-parser)
  - [option() parser](#option-parser)
  - [flag() parser](#flag-parser)
  - [negatableFlag() parser](#negatableflag-parser)
  - [argument() parser](#argument-parser)
  - [command() parser](#command-parser)
  - [passThrough() parser](#passthrough-parser)
  - [Parser priority and state management](#parser-priority-and-state-management)
  - [Working with primitive parsers](#working-with-primitive-parsers)
  - [Hidden parsers](#hidden-parsers)
- [Value parsers](#value-parsers)
  - [string() parser](#string-parser)
  - [regExp() parser](#regexp-parser)
  - [keyValue() parser](#keyvalue-parser)
  - [integer() parser](#integer-parser)
  - [float() parser](#float-parser)
  - [fileSize() parser](#filesize-parser)
  - [color() parser](#color-parser)
  - [choice() parser](#choice-parser)
  - [biject() parser](#biject-parser)
  - [normalizeInput() combinator](#normalizeinput-combinator)
  - [withSuggestions() combinator](#withsuggestions-combinator)
  - [transform() combinator](#transform-combinator)
  - [firstOf() combinator](#firstof-combinator)
  - [json() parser](#json-parser)
  - [cron() parser](#cron-parser)
  - [url() parser](#url-parser)
  - [origin() parser](#origin-parser)
  - [locale() parser](#locale-parser)
  - [uuid() parser](#uuid-parser)
  - [semVer() parser](#semver-parser)
  - [port() parser](#port-parser)
  - [ipv4() parser](#ipv4-parser)
  - [hostname() parser](#hostname-parser)
  - [email() parser](#email-parser)
  - [socketAddress() parser](#socketaddress-parser)
  - [portRange() parser](#portrange-parser)
  - [macAddress() parser](#macaddress-parser)
  - [domain() parser](#domain-parser)
  - [ipv6() parser](#ipv6-parser)
  - [ip() parser](#ip-parser)
  - [cidr() parser](#cidr-parser)
  - [path() parser](#path-parser)
  - [Creating custom value parsers](#creating-custom-value-parsers)
  - [Async value parsers](#async-value-parsers)
  - [Completion suggestions](#completion-suggestions)
- [Modifying combinators](#modifying-combinators)
  - [Fluent modifier style](#fluent-modifier-style)
  - [optional() parser](#optional-parser)
  - [withDefault() parser](#withdefault-parser)
  - [deferredValue() parser](#deferredvalue-parser)
  - [map() parser](#map-parser)
  - [multiple() parser](#multiple-parser)
  - [nonEmpty() parser](#nonempty-parser)
- [Construct combinators](#construct-combinators)
  - [object() parser](#object-parser)
  - [tuple() parser](#tuple-parser)
  - [seq() parser](#seq-parser)
  - [or() parser](#or-parser)
  - [merge() parser](#merge-parser)
  - [concat() parser](#concat-parser)
  - [longestMatch() parser](#longestmatch-parser)
  - [conditional() parser](#conditional-parser)
  - [group() parser](#group-parser)
  - [Duplicate option detection](#duplicate-option-detection)
- [Inter-option dependencies](#inter-option-dependencies)
  - [Creating a dependency source](#creating-a-dependency-source)
  - [Creating a derived parser](#creating-a-derived-parser)
  - [Async factory support](#async-factory-support)
  - [Using dependencies in parsers](#using-dependencies-in-parsers)
  - [Option ordering independence](#option-ordering-independence)
  - [Default value behavior](#default-value-behavior)
  - [Multiple dependencies with deriveFrom()](#multiple-dependencies-with-derivefrom)
  - [Chaining derived dependency sources](#chaining-derived-dependency-sources)
  - [Shell completion support](#shell-completion-support)
  - [Practical example: Git-like CLI](#practical-example-git-like-cli)
  - [Interactive sources](#interactive-sources)
  - [Evaluation order and failures](#evaluation-order-and-failures)
- [Derived defaults](#derived-defaults)
  - [Basic usage](#basic-usage)
  - [Priority order](#priority-order)
  - [Validation](#validation)
  - [Async resolvers](#async-resolvers)
  - [Help defaults](#help-defaults)
  - [Composing with other sources](#composing-with-other-sources)
- [Shell completion](#shell-completion)
  - [How completion works](#how-completion-works)
  - [The Suggestion type](#the-suggestion-type)
  - [Parser.suggest() methods](#parsersuggest-methods)
  - [ValueParser.suggest() methods](#valueparsersuggest-methods)
  - [Shell script generation](#shell-script-generation)
  - [Integration with run()](#integration-with-run)
  - [Setup instructions](#setup-instructions)
- [Man pages](#man-pages)
  - [Basic usage](#basic-usage-1)
  - [Using with Program](#using-with-program)
  - [Man page options](#man-page-options)
  - [Defaults and choices](#defaults-and-choices)
  - [Complete example](#complete-example)
  - [Generated man page structure](#generated-man-page-structure)
  - [Command alias documentation](#command-alias-documentation)
  - [Environment documentation](#environment-documentation)
  - [Async parsers](#async-parsers)
  - [Integration patterns](#integration-patterns)
  - [Roff formatting](#roff-formatting)
  - [Viewing generated man pages](#viewing-generated-man-pages)
  - [CLI tool](#cli-tool)
- [Markdown command references](#markdown-command-references)
  - [Declaring coverage](#declaring-coverage)
  - [Collecting supported definitions](#collecting-supported-definitions)
  - [Build and runtime entry points](#build-and-runtime-entry-points)
  - [Visibility, formatting, and anchors](#visibility-formatting-and-anchors)
- [Command discovery](#command-discovery)
  - [Command modules](#command-modules)
  - [Running a discovered program](#running-a-discovered-program)
  - [Running with static module maps](#running-with-static-module-maps)
  - [Generating static module maps](#generating-static-module-maps)
  - [Running manually imported commands](#running-manually-imported-commands)
  - [Lifecycle hooks](#lifecycle-hooks)
  - [Testing a discovered program](#testing-a-discovered-program)
  - [File names and extensions](#file-names-and-extensions)
  - [Duplicate paths](#duplicate-paths)
  - [When to use command discovery](#when-to-use-command-discovery)
- [Structured messages](#structured-messages)
  - [Template literal syntax](#template-literal-syntax)
  - [Message components](#message-components)
  - [Value interpolation](#value-interpolation)
  - [Explicit component creation](#explicit-component-creation)
  - [Message composition](#message-composition)
  - [Line break handling](#line-break-handling)
  - [Terminal output](#terminal-output)
  - [Error handling](#error-handling-2)
  - [Custom printers](#custom-printers)
  - [Output customization](#output-customization)
  - [Customizing parser error messages](#customizing-parser-error-messages)
  - [Automatic “Did you mean?” suggestions](#automatic-did-you-mean-suggestions)
  - [Terminal themes](#terminal-themes)
  - [Injecting a message formatter](#injecting-a-message-formatter)
- [Runners and execution](#runners-and-execution)
  - [Bundling parsers with metadata](#bundling-parsers-with-metadata)
  - [Low-level parsing with parse()](#low-level-parsing-with-parse)
  - [Mid-level execution with @optique/core/facade](#mid-level-execution-with-optiquecorefacade)
  - [High-level execution with @optique/run](#high-level-execution-with-optiquerun)
  - [Async parser execution](#async-parser-execution)
  - [Type inference with InferValue<T>](#type-inference-with-infervaluet)
  - [When to use each approach](#when-to-use-each-approach)
  - [Custom terminal presentation](#custom-terminal-presentation)
- [Extending Optique with runtime context](#extending-optique-with-runtime-context)
  - [Introduction](#introduction)
  - [The annotations system](#the-annotations-system)
  - [Basic usage](#basic-usage-3)
  - [Creating custom parsers with annotations](#creating-custom-parsers-with-annotations)
  - [Declaring empty-input behavior](#declaring-empty-input-behavior)
  - [Use cases](#use-cases)
  - [Type safety](#type-safety)
  - [Best practices](#best-practices-1)
  - [Advanced patterns](#advanced-patterns)
  - [API reference](#api-reference)
  - [The source context system](#the-source-context-system)
  - [Using runWith()](#using-runwith)
  - [Building custom source contexts](#building-custom-source-contexts)
  - [Limitations and considerations](#limitations-and-considerations)
  - [Source-only documentation](#source-only-documentation)
- [Testing](#testing)
  - [Execution boundaries](#execution-boundaries)
  - [Choosing a layer](#choosing-a-layer)
  - [Testing a parser](#testing-a-parser)
  - [Testing a run](#testing-a-run)
  - [Testing command discovery and dispatch](#testing-command-discovery-and-dispatch)
  - [Testing a real CLI](#testing-a-real-cli)
  - [Shared contracts](#shared-contracts)
- [CLI patterns cookbook](#cli-patterns-cookbook)
  - [Core patterns](#core-patterns)
  - [Default value patterns](#default-value-patterns)
  - [Application structure patterns](#application-structure-patterns)
  - [Application helper patterns](#application-helper-patterns)
  - [Integration patterns](#integration-patterns-1)
- [Common pitfalls](#common-pitfalls)
  - [or() is not “optional alternatives”](#or-is-not-optional-alternatives)
  - [optional() versus withDefault()](#optional-versus-withdefault)
  - [What is required by default](#what-is-required-by-default)
  - [Parsing order is free, not positional](#parsing-order-is-free-not-positional)
  - [multiple() never fails on its own](#multiple-never-fails-on-its-own)
  - [Synchronous versus asynchronous parsing](#synchronous-versus-asynchronous-parsing)
  - [Fallback sources: environment, config, and derived defaults](#fallback-sources-environment-config-and-derived-defaults)
  - [Value parser surprises](#value-parser-surprises)
  - [Type-level limits](#type-level-limits)
  - [run() exits the process](#run-exits-the-process)
  - [Other sharp edges](#other-sharp-edges)

# Optique tutorial: Build type-safe CLIs step by step

Optique is a type-safe combinatorial CLI parser that makes building command-line interfaces both powerful and predictable. Unlike traditional CLI parsers that rely on configuration objects, Optique uses composable functions that automatically infer TypeScript types.

## How Optique works

Instead of describing your CLI with configuration objects, you _build_ it using small, composable functions called _parser combinators_. TypeScript automatically infers the exact type of data your parser will produce. For a deeper look at this approach and how it compares to other CLI libraries, see Why Optique?.

The core building blocks are:

- [`option()`](#option-parser) and [`argument()`](#argument-parser) for individual CLI elements
- [`object()`](#object-parser) to group parsers into structured results
- [`or()`](#or-parser) for mutually exclusive alternatives
- [`optional()`](#optional-parser), [`multiple()`](#multiple-parser), and [`merge()`](#merge-parser) for flexible composition

In this tutorial, we'll build progressively more complex CLI applications, starting with simple options and building up to production-ready tools with integration support.

## Getting started

The journey into parser combinators begins with understanding the fundamental building blocks. In this section, we'll explore the most basic parsers and see how TypeScript's type inference makes CLI development both safer and more enjoyable.

Every CLI parser in Optique is a function that takes command-line arguments and produces either a successfully parsed value or an error. The key insight is that these parsers can be composed and combined to create more sophisticated argument handling without losing type information.

### Your first CLI: single option

Let's start with the simplest possible CLI—a greeting program that accepts a name. This example demonstrates the core concepts of value parsers and type inference.

```ts
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run, print } from "@optique/run";
import { message } from "@optique/core/message";

// Create a parser for --name option
const nameParser = option("--name", string());

// Run the parser with some example arguments
const result = run(nameParser, {
  args: ["--name", "Alice"],
});

print(message`Hello, ${result}!`);
// Output: Hello, Alice!
```

This simple example demonstrates several important concepts:

[Value parsers](#value-parsers) : The [`string()`](#string-parser) function is a [_value parser_](#value-parsers)—it knows how to convert a raw command-line argument (which is always a string) into a typed value. Optique provides many built-in value parsers for common data types.

Type inference : Notice how TypeScript automatically infers that `nameParser` returns a `Parser<string>`. You don't need to write any type annotations—the compiler figures out the types based on how you compose the parsers.

Result handling : The _@optique/run_ version of `run()` never returns on errors—it displays error messages and exits the process automatically. This makes CLI applications simpler since you only need to handle the success case.

Boolean flags work differently—they don't take values and simply indicate presence or absence:

```ts
import { option } from "@optique/core/primitives";
import { run } from "@optique/run";

// Boolean flag (no value parser needed)
const verboseParser = option("-v", "--verbose");

const result = run(verboseParser);

// This returns true when present, false when absent
```

### Working with positional arguments

While options use flags like `--name` or `-v`, positional arguments are values that appear in specific positions on the command line. Think of commands like `cp source.txt destination.txt`—the filenames are positional arguments because their meaning depends on their position, not on any flag.

Positional arguments are essential for creating intuitive CLIs. Users expect to type `git commit message.txt` rather than `git commit --file message.txt`. Let's create a file processor that demonstrates this pattern:

```ts
import { argument } from "@optique/core/primitives";
import { run, print } from "@optique/run";
import { path } from "@optique/run/valueparser";
import { message } from "@optique/core/message";

// Create a parser for a required file argument
const fileParser = argument(path({ metavar: "FILE" }));

const result = run(fileParser, {
  args: ["input.txt"],
});

print(message`Processing file: ${result}`);
// Output: Processing file: input.txt
```

The [`argument()`](#argument-parser) function creates a parser that consumes the next positional argument from the command line. The [`path()`](#path-parser) value parser is perfect for file and directory paths, and we'll explore its validation capabilities later in the tutorial.

The `metavar: "FILE"` parameter is used in help text generation. Instead of showing a generic placeholder, help messages will display `FILE` to indicate what kind of argument is expected.

### Combining options and arguments

Real CLI programs usually need both options and arguments working together. This is where Optique's compositional nature shines—the [`object()`](#object-parser) combinator lets us group multiple parsers into a single, structured result.

The `object()` combinator is one of the most important tools in Optique. It takes multiple named parsers and combines them into a single parser that produces an object with all the parsed values. The beauty is that TypeScript automatically infers the exact shape of this object, including which fields are optional and what types they contain.

```ts
import { object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run, print } from "@optique/run";
import { path } from "@optique/run/valueparser";
import { message } from "@optique/core/message";

const parser = object({
  file: argument(path({ metavar: "FILE" })),
  output: option("-o", "--output", path({ metavar: "OUTPUT" })),
  verbose: option("-v", "--verbose"),
});

// TypeScript automatically infers the complete type!
type Config = InferValue<typeof parser>;

const config: Config = run(parser, {
  args: ["input.txt", "--output", "output.txt", "--verbose"],
});

print(message`Converting ${config.file} to ${config.output}.`);
if (config.verbose) {
  print(message`Verbose mode enabled.`);
}
```

This example showcases the power of parser composition. We've created a parser that handles both positional arguments and options, and TypeScript automatically infers the complete result type. The `config` object is fully typed—the compiler knows that `file` and `output` are strings, while `verbose` is a boolean.

Notice how natural the composition feels. Each parser handles one concern:

- `argument(path(...))` handles the required input file
- `option("-o", "--output", path(...))` handles the optional output location
- `option("-v", "--verbose")` handles the verbose flag

The `object()` combinator weaves them together into a cohesive whole, and the type system ensures everything fits together correctly.

> [!NOTE] The `InferValue<T>` utility type extracts the TypeScript type that a parser will produce. This is useful for type annotations and ensuring type safety throughout your application. However, in most cases you won't need it—TypeScript's inference handles everything automatically.

## Value parsers and validation

[Value parsers](#value-parsers) are the foundation of type-safe CLI parsing. While command-line arguments are always strings, your application needs them as numbers, URLs, file paths, or other typed values. Value parsers handle this conversion and provide validation at parse time, catching errors before they can cause problems in your application logic.

The philosophy behind Optique's value parsers is “fail fast, fail clearly.” Instead of letting invalid data flow through your application and cause mysterious errors later, value parsers validate input immediately and provide clear error messages that help users fix their mistakes.

### Rich value types with built-in validation

Optique provides powerful value parsers that go beyond simple strings. Each parser not only handles type conversion but also provides meaningful validation rules. Let's explore the most commonly used ones, with special attention to the versatile `path()` parser:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { run, print } from "@optique/run";
import { optional, withDefault, map } from "@optique/core/modifiers";

const parser = object({
  name: option("-n", "--name", string()),
  config: optional(option("-c", "--config", string())),
  debug: option("--debug"),
  upperName: map(argument(string({ metavar: "NAME" })), (s) => s.toUpperCase()),
  host: withDefault(option("-h", "--host", string()), "localhost"),
  port: withDefault(option("-p", "--port", string()), "8080"),
  portDescription: map(
    withDefault(option("-p", "--port", string()), "8080"),
    (port) => `Server will run on port ${port}`,
  ),
});

const prog = defineProgram({
  parser,
  metadata: { name: "server" },
});

const config = run(prog, {
  args: ["--name", "test"],
});

// Optional properties need checking
if (config.config) {
  print(message`Using config: ${config.config}.`);
}

// Default values are always available
print(message`Starting ${config.upperName} on ${config.host}:${config.port.toString()}.`);
print(message`${config.portDescription}`);
```

_Value transformation with `map()`_: The `map()` combinator deserves special attention. It allows you to transform parsed values while preserving the original parsing logic. This is incredibly useful for normalizing data, computing derived values, or adapting to different data formats your application expects.

### Repeatable values with `multiple()`

Command-line interfaces often need to accept multiple values for the same option. Consider `gcc -I include1 -I include2 -I include3` or `curl -H "Accept: application/json" -H "Authorization: Bearer token"`. The [`multiple()`](#multiple-parser) combinator handles these patterns naturally.

What makes `multiple()` special is how it handles the common case gracefully. When no matches are found, it returns an empty array rather than failing to parse. This means you can make repeated options truly optional—if the user doesn't provide any, your application gets an empty array and can continue normally:

```ts
import { object } from "@optique/core/constructs";
import { message, values } from "@optique/core/message";
import { multiple } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { path, print, run } from "@optique/run";
import { string } from "@optique/core/valueparser";

const parser = object({
  // Multiple files with constraints
  files: multiple(argument(path()), { min: 1, max: 5 }),
  // Multiple options (can be empty)
  headers: multiple(option("-H", "--header", string())),
  // Multiple with no constraints
  tags: multiple(option("-t", "--tag", string())),
  // Boolean flag (single occurrence)
  verbose: option("-v", "--verbose"),
});

// Usage: myapp file1.txt file2.txt -H "Accept: application/json" -H "User-Agent: myapp" -t web -t api -v
const config = run(parser, {
  args: [
    "file1.txt",
    "file2.txt",
    "-H",
    "Accept: application/json",
    "-H",
    "User-Agent: myapp",
    "-t",
    "web",
    "-t",
    "api",
    "-v",
  ],
});

print(message`Processing ${config.files.length.toString()} files:`);

config.files.forEach((file, index) => {
  print(message`  ${(index + 1).toString()}. ${file}`);
});

if (config.headers.length > 0) {
  print(message`Custom headers:`);
  config.headers.forEach((header) => {
    print(message`  ${header}`);
  });
}

print(message`Tags: ${values(config.tags)}.`);
```

_Constraints and validation_: The `{ min: 1, max: 5 }` constraint in the files example demonstrates another powerful feature. You can specify minimum and maximum bounds for repeated values, ensuring your application receives a reasonable number of arguments. This prevents both user error (forgetting to specify required files) and potential abuse (specifying thousands of files that might overwhelm your system).

The `multiple()` combinator automatically provides empty arrays as defaults when no matches are found, making it safe to use without additional null checking. Your code can always assume arrays exist, simplifying the logic considerably.

## Building subcommands

Subcommands are the hallmark of sophisticated CLI tools. They allow you to group related functionality under a single program while keeping individual commands focused and easy to understand. Think of `git add`, `docker run`, or `npm install`—each subcommand is essentially a mini-program with its own options and behavior.

The [`command()`](#command-parser) combinator makes subcommands natural to express in Optique. Unlike some CLI libraries that require complex routing logic, Optique treats subcommands as just another form of parser composition. This means you can combine subcommands with all the other patterns you've learned—they can have optional parameters, repeated arguments, discriminated unions, and more.

### Git-style CLI

Let's build a `git`-like CLI that demonstrates how subcommands work in practice. Each subcommand will have its own unique options, but they'll all be part of a single, type-safe parser:

```ts
import { object, or } from "@optique/core/constructs";
import { multiple } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { argument, command, constant, option } from "@optique/core/primitives";
import { path, run } from "@optique/run";
import { string } from "@optique/core/valueparser";

const parser = or(
  command(
    "add",
    object({
      type: constant("add"),
      files: multiple(argument(path())),
      all: option("-A", "--all"),
      force: option("-f", "--force"),
    }),
  ),
  command(
    "commit",
    object({
      type: constant("commit"),
      message: option("-m", "--message", string()),
      amend: option("--amend"),
      all: option("-a", "--all"),
    }),
  ),
  command(
    "push",
    object({
      type: constant("push"),
      remote: option("-r", "--remote", string()),
      force: option("-f", "--force"),
      setUpstream: option("-u", "--set-upstream"),
    }),
  ),
);

// TypeScript creates a perfect discriminated union
type GitCommand = InferValue<typeof parser>;

const result = run(parser, {
  args: ["commit", "-m", "Fix parsing bug", "--amend"],
});
```

### Nested subcommands

For more complex tools, you can nest subcommands multiple levels deep:

```ts
import { object, or } from "@optique/core/constructs";
import { argument, command, constant, option } from "@optique/core/primitives";
import { run } from "@optique/run";
import { choice, string } from "@optique/core/valueparser";

// Second-level commands for "app config"
const configCommands = or(
  command(
    "get",
    object({
      action: constant("get"),
      key: argument(string({ metavar: "KEY" })),
      format: option("-f", "--format", choice(["json", "yaml", "plain"])),
    }),
  ),
  command(
    "set",
    object({
      action: constant("set"),
      key: argument(string({ metavar: "KEY" })),
      value: argument(string({ metavar: "VALUE" })),
      global: option("-g", "--global"),
    }),
  ),
  command(
    "list",
    object({
      action: constant("list"),
      format: option("-f", "--format", choice(["json", "yaml", "table"])),
    }),
  ),
);

// Top-level commands
const parser = or(
  // Nested: app config get/set/list
  command(
    "config",
    object({
      command: constant("config"),
      subcommand: configCommands,
    }),
  ),
  // Simple: app init
  command(
    "init",
    object({
      command: constant("init"),
      template: option("-t", "--template", string()),
      force: option("-f", "--force"),
    }),
  ),
  // Simple: app build
  command(
    "build",
    object({
      command: constant("build"),
      watch: option("-w", "--watch"),
      minify: option("-m", "--minify"),
    }),
  ),
);

// Usage examples:
// app config get database.url --format json
// app config set database.url "postgres://localhost/mydb" --global
// app init --template react --force
// app build --watch --minify

const result = run(parser, {
  args: ["config", "set", "api.url", "https://api.example.com", "--global"],
});
```

_The power of nested parsing_: Notice how the nested structure mirrors the command structure itself. The `config` command contains its own subparser that handles `get`, `set`, and `list`. This compositional approach scales naturally—you can nest commands as deeply as needed without losing type safety or clarity.

_Global vs. local options_: This pattern also demonstrates how to handle global options (like `--global-config`) that apply to all commands, while still providing command-specific options. The type system ensures that you can only access the options that are actually available for each command.

This pattern scales well for complex CLI tools with multiple levels of subcommands, each with their own options and behaviors. The type system tracks the structure automatically, so you never have to worry about accessing the wrong properties or forgetting to handle a case.

### When commands outgrow one file

The examples above define the command tree directly with `command()` and `or()`. That is the clearest way to learn the model, and it works well for small and medium CLIs. When each command starts to feel like its own module, _@optique/discover_ can build the same command tree from files instead.

> [!WARNING] `runProgram()` discovers command modules from the runtime file system and imports them dynamically. This is useful for source-layout CLIs, but it is not a good default when the CLI must be aggressively tree-shaken, statically bundled, or packaged as a single executable. In those cases, import command modules manually and pass them as `commands`.

Each command module default-exports a command created with `defineCommand()`. The entry point then points `runProgram()` at the command directory:

```ts
import { message } from "@optique/core/message";
import { runProgram } from "@optique/discover";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: {
    name: "app",
    brief: message`Project tools.`,
  },
});
```

For a bundled CLI, declare each command's path and pass the imported commands directly:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand, runProgram } from "@optique/discover";

const build = defineCommand({
  path: ["build"],
  parser: object({
    target: option("--target", string()),
  }),
  metadata: {
    brief: message`Build the project.`,
  },
  handler(value) {
    console.log(`Building ${value.target}.`);
  },
});

await runProgram({
  commands: [build],
  metadata: {
    name: "app",
    brief: message`Project tools.`,
  },
});
```

With this layout:

```text
commands/
  build.ts
  deploy.ts
  config/
    set.ts
```

the file paths become command paths:

```bash
app build
app deploy
app config set
```

Use this pattern when the command file is the natural place to keep the parser, help metadata, and handler together. See the [command discovery guide](#command-discovery) for the full API and the [cookbook recipe](#file-based-command-discovery) for a complete example.

## Modularization and reusability

As CLI applications grow in complexity, you'll find yourself repeating similar patterns across different commands. Database connection options, logging configuration, and authentication settings tend to appear in multiple places. Rather than duplicating this logic, Optique provides powerful tools for creating reusable, composable option groups.

The [`merge()`](#merge-parser) combinator is the key to building modular CLI applications. It allows you to define option groups once and reuse them across different commands, while maintaining complete type safety. This approach promotes consistency across your CLI—users learn the database options once and can apply that knowledge to any command that needs database access.

### Reusable option groups with `merge()`

The philosophy behind option groups is separation of concerns. Instead of monolithic parsers that handle everything, you create focused parsers that handle specific areas of functionality. Then you compose these focused parsers in different combinations depending on what each command needs:

```ts
import { merge, object, or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { constant, option } from "@optique/core/primitives";
import { path, run } from "@optique/run";
import { choice, integer, string } from "@optique/core/valueparser";

// Define reusable option groups
const networkOptions = object("Network", {
  host: option("--host", string({ metavar: "HOST" })),
  port: option("--port", integer({ min: 1, max: 0xffff })),
});

const authOptions = object("Authentication", {
  username: option("-u", "--user", string({ metavar: "USER" })),
  password: optional(option("-p", "--password", string({ metavar: "PASS" }))),
  token: optional(option("-t", "--token", string({ metavar: "TOKEN" }))),
});

const loggingOptions = object("Logging", {
  logLevel: option("--log-level", choice(["debug", "info", "warn", "error"])),
  logFile: optional(option("--log-file", path({ metavar: "FILE" }))),
});

// Combine groups differently for different modes
const parser = or(
  // Development mode: minimal required options
  merge(object({ mode: constant("dev") }), networkOptions, object({ debug: option("--debug") })),

  // Production mode: full configuration required
  merge(
    object({ mode: constant("prod") }),
    networkOptions,
    authOptions,
    loggingOptions,
    object({
      configFile: option("-c", "--config", path({ mustExist: true })),
      workers: option("-w", "--workers", integer({ min: 1, max: 16 })),
    }),
  ),
);

const config = run(parser, {
  args: [
    "--host",
    "0.0.0.0",
    "--port",
    "8080",
    "--user",
    "admin",
    "--log-level",
    "info",
    "--config",
    "prod.json",
    "--workers",
    "4",
  ],
});
```

### Real-world example: deployment tool CLI

Let's build a comprehensive deployment tool that demonstrates all the features we've learned:

```ts
import { merge, object, or } from "@optique/core/constructs";
import { multiple, optional, withDefault } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { argument, command, constant, option } from "@optique/core/primitives";
import { path, run } from "@optique/run";
import { choice, integer, string, url } from "@optique/core/valueparser";

// Reusable option groups
const commonOptions = object("Common", {
  verbose: optional(option("-v", "--verbose")),
  config: optional(option("-c", "--config", path({ mustExist: true }))),
  dryRun: optional(option("--dry-run")),
});

const environmentOptions = object("Environment", {
  environment: argument(choice(["dev", "staging", "prod"])),
  region: option("-r", "--region", string()),
  timeout: withDefault(option("-t", "--timeout", integer({ min: 0 })), 300),
});

const deployOptions = object("Deploy", {
  image: option("-i", "--image", string({ metavar: "IMAGE:TAG" })),
  replicas: withDefault(option("--replicas", integer({ min: 1, max: 50 })), 1),
  healthCheck: option("--health-check", url()),
  secrets: multiple(option("-s", "--secret", string())),
});

// Main CLI parser
const deploymentTool = object({
  // Global options available to all commands
  globalConfig: optional(option("--global-config", path())),
  quiet: optional(option("-q", "--quiet")),

  // Command with rich subcommand structure
  command: or(
    // Deploy command: merge multiple option groups
    command(
      "deploy",
      merge(
        object({ action: constant("deploy") }),
        commonOptions,
        environmentOptions,
        deployOptions,
        object({
          // Deploy-specific options
          force: optional(option("-f", "--force")),
          rollback: optional(option("--rollback-on-failure")),
        }),
      ),
    ),

    // Status command: simpler option set
    command(
      "status",
      merge(
        object({ action: constant("status") }),
        commonOptions,
        object({
          environment: argument(choice(["dev", "staging", "prod"])),
          watch: optional(option("-w", "--watch")),
          format: withDefault(option("--format", choice(["table", "json", "yaml"])), "table"),
        }),
      ),
    ),

    // Rollback command: targeted options
    command(
      "rollback",
      merge(
        object({ action: constant("rollback") }),
        commonOptions,
        environmentOptions,
        object({
          revision: option("--revision", string({ metavar: "REV" })),
          confirm: optional(option("--confirm")),
        }),
      ),
    ),

    // Logs command: streaming options
    command(
      "logs",
      merge(
        object({ action: constant("logs") }),
        commonOptions,
        object({
          environment: argument(choice(["dev", "staging", "prod"])),
          service: argument(string({ metavar: "SERVICE" })),
          follow: optional(option("-f", "--follow")),
          lines: withDefault(option("-n", "--lines", integer({ min: 1 })), 100),
          since: optional(option("--since", string({ metavar: "TIME" }))),
        }),
      ),
    ),
  ),
});

// The complete inferred type - look how rich this is!
type DeployConfig = InferValue<typeof deploymentTool>;

// Example usage scenarios:
// deploy-tool deploy prod -i myapp:v1.2.3 --replicas 5 --health-check https://api.example.com/health -v
// deploy-tool status staging --watch --format json
// deploy-tool rollback prod --revision v1.2.2 --confirm
// deploy-tool logs prod api-service --follow --lines 1000

const config = run(deploymentTool, {
  args: [
    "deploy",
    "prod",
    "--image",
    "myapp:v1.2.3",
    "--replicas",
    "3",
    "--health-check",
    "https://api.example.com/health",
    "--secret",
    "DB_PASSWORD",
    "--secret",
    "API_KEY",
    "--region",
    "us-east-1",
    "--verbose",
    "--force",
  ],
});
```

This example showcases:

- _Modular design_ with reusable option groups (`commonOptions`, `environmentOptions`, `deployOptions`)
- _Rich type inference_ with complex discriminated unions
- _Flexible composition_ using `merge()` to combine option groups differently per command
- _Real-world validation_ with path checking, URL validation, integer bounds, and choice constraints

The `merge()` combinator is particularly powerful here—it lets us define option groups once and reuse them across different commands, while TypeScript automatically combines the types correctly.

## Production CLI applications

Throughout this tutorial, we've been using _@optique/run_ which provides a batteries-included experience for building CLI applications. This is the recommended approach for most use cases, as it handles all the common concerns automatically: reading from [`process.argv`] (or [`Deno.args`] on Deno), detecting terminal capabilities, displaying help text, and exiting with appropriate status codes.

However, it's worth understanding the difference between _@optique/run_ and _@optique/core_, and when you might choose one over the other.

[`process.argv`]: https://nodejs.org/api/process.html#processargv
[`Deno.args`]: https://docs.deno.com/api/deno/~/Deno.args

### _@optique/run_ vs. _@optique/core_

The difference between _@optique/core_ and _@optique/run_ is primarily about convenience and control:

Use _@optique/run_ when:

- Building standalone CLI applications
- You want automatic [`process.argv`] (or [`Deno.args`] on Deno) handling and error display
- You need terminal capability detection (colors, width)
- You prefer convention over configuration

Use _@optique/core_ when:

- Building libraries that need to parse CLI-like arguments
- Working in web applications or environments without [`node:process`]
- You need full control over error handling and result processing
- You want to integrate parsing into larger application logic

Here's how the same parser would work with _@optique/core_:

```ts
import type { Program } from "@optique/core/program";
import type { InferValue } from "@optique/core/parser";
import { object } from "@optique/core/constructs";
import { runParser } from "@optique/core/facade";
import { optional } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import process from "node:process";

const parser = object({
  input: argument(string({ metavar: "FILE" })),
  output: option("-o", "--output", string({ metavar: "FILE" })),
  port: optional(option("-p", "--port", integer({ min: 1, max: 0xffff }))),
  verbose: option("-v", "--verbose"),
});

const prog: Program<"sync", InferValue<typeof parser>> = {
  parser,
  metadata: { name: "myapp" },
};

// @optique/core requires explicit argument handling
const config = runParser(prog, process.argv.slice(2), {
  onError: process.exit,
  help: { option: true, onShow: process.exit },
});

console.log(`Processing ${config.input} -> ${config.output}.`);
if (config.port) {
  console.log(`Server will run on port ${config.port}.`);
}
```

Compare this to the _@optique/run_ version we've been using throughout this tutorial:

```ts
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { path, run, print } from "@optique/run";
import { message } from "@optique/core/message";

const parser = object({
  input: argument(path({ mustExist: true, metavar: "FILE" })),
  output: option("-o", "--output", path({ metavar: "FILE" })),
  port: optional(option("-p", "--port", integer({ min: 1, max: 0xffff }))),
  verbose: option("-v", "--verbose"),
});

// @optique/run handles everything automatically
const config = run(parser);

print(message`Processing ${config.input} -> ${config.output}.`);
if (config.port) {
  print(message`Server will run on port ${config.port.toString()}.`);
}
```

The _@optique/run_ version is much more concise and handles all error cases automatically.

[`node:process`]: https://nodejs.org/api/process.html

### Configuration options

_@optique/run_ provides several configuration options for fine-tuning behavior:

```ts
import type { Program } from "@optique/core/program";
import type { InferValue } from "@optique/core/parser";
import { object } from "@optique/core/constructs";
import { map, optional, withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { path, print, run } from "@optique/run";
import { integer, string } from "@optique/core/valueparser";

const parser = object({
  name: option("-n", "--name", string()),
  config: optional(option("-c", "--config", path())),
  port: withDefault(option("-p", "--port", integer()), 3000),
  portDescription: map(
    withDefault(option("--port", integer()), 3000),
    (port) => `Server will run on port ${port}`,
  ),
});

const prog: Program<"sync", InferValue<typeof parser>> = {
  parser,
  metadata: { name: "my-tool" },
};

const config = run(prog, {
  help: "both", // Enable --help option AND help subcommand
  aboveError: "usage", // Show usage information above errors
  colors: true, // Force colored output (auto-detected by default)
  maxWidth: 100, // Set help text width (auto-detected by default)
  termWidth: "auto", // Fit the term column to visible help entries
  errorExitCode: 2, // Custom exit code for errors (default: 1)
});

// The help system automatically generates comprehensive help text:
// $ my-tool --help
// $ my-tool help
```

With `termWidth: "auto"`, Optique measures the terminal display width of visible terms after built-in help/version/completion entries have been added. The default remains a fixed 26-column term width when this option is omitted.

### Complete CLI application

Here's a complete, production-ready CLI application using everything we've learned:

```ts
#!/usr/bin/env node
import { merge, object, or } from "@optique/core/constructs";
import { multiple, optional, withDefault } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import type { Program } from "@optique/core/program";
import { argument, command, constant, option } from "@optique/core/primitives";
import { choice, integer, string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { path, run } from "@optique/run";

// Reusable option groups
const globalOptions = object("Global Options", {
  config: optional(option("-c", "--config", path({ mustExist: true }))),
  verbose: optional(option("-v", "--verbose")),
  quiet: optional(option("-q", "--quiet")),
});

const buildOptions = object("Build Options", {
  watch: optional(option("-w", "--watch")),
  minify: optional(option("--minify")),
  sourcemap: withDefault(option("--sourcemap", choice(["inline", "external", "none"])), "external"),
  outDir: withDefault(option("--out-dir", path()), "./dist"),
});

// Complete CLI parser
const cli = merge(
  globalOptions,
  object({
    command: or(
      // Build command
      command(
        "build",
        merge(
          object({ action: constant("build") }),
          buildOptions,
          object({
            entry: multiple(argument(path({ mustExist: true })), { min: 1 }),
            target: withDefault(
              option("--target", choice(["es2015", "es2018", "es2022", "esnext"])),
              "es2018",
            ),
          }),
        ),
      ),

      // Dev command
      command(
        "dev",
        merge(
          object({ action: constant("dev") }),
          buildOptions,
          object({
            port: withDefault(option("-p", "--port", integer({ min: 1, max: 0xffff })), 3000),
            host: withDefault(option("--host", string()), "localhost"),
            open: optional(option("--open")),
          }),
        ),
      ),

      // Test command
      command(
        "test",
        object({
          action: constant("test"),
          watch: optional(option("-w", "--watch")),
          coverage: optional(option("--coverage")),
          pattern: optional(option("--pattern", string())),
          timeout: withDefault(option("--timeout", integer({ min: 1 })), 5000),
        }),
      ),
    ),
  }),
);

type Config = InferValue<typeof cli>;

const prog: Program<"sync", Config> = {
  parser: cli,
  metadata: {
    name: "build-tool",
    version: "1.0.0",
    brief: message`A modern build tool for JavaScript projects`,
  },
};

// Run with comprehensive configuration
const config: Config = run(prog, {
  help: "both", // Both --help and help command
  version: prog.metadata.version, // Enable version display
  aboveError: "usage", // Show usage on errors
  colors: true, // Colored output
});
```

This complete example demonstrates:

- _Process integration_ with automatic `process.argv` handling
- _Comprehensive help system_ with both `--help` and `help` command
- _Error handling_ with custom exit codes and error formatting
- _Type safety_ throughout the entire application
- _Modular design_ with reusable option groups
- _Real-world patterns_ commonly used in build tools and CLI applications

Usage examples:

```bash
# Build command
$ build-tool build src/index.ts --target es2022 --minify -v

# Dev server
$ build-tool dev --port 8080 --open --watch

# Testing
$ build-tool test --coverage --pattern "*.spec.ts" --timeout 10000

# Help system
$ build-tool --help
$ build-tool help
$ build-tool help build
```

## Integrating external data sources

Real CLI applications often get values from multiple sources beyond command-line arguments. Optique's integration packages let you layer these sources with a clear priority order, all while preserving the same composition model.

### Environment variables with _@optique/env_

Use `bindEnv()` to fall back to an environment variable when a CLI option is not provided:

```ts
import { bindEnv, createEnvContext } from "@optique/env";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

const envContext = createEnvContext({ prefix: "MYAPP_" });

const parser = object({
  host: bindEnv(option("--host", string()), {
    context: envContext,
    key: "HOST",
    parser: string(),
    default: "localhost",
  }),
  port: bindEnv(option("--port", integer()), {
    context: envContext,
    key: "PORT",
    parser: integer(),
    default: 3000,
  }),
});

// Pass the context to the runner
const result = await runAsync(parser, {
  contexts: [envContext],
});
```

Priority order: CLI argument > environment variable > default value. With the `MYAPP_` prefix, the parser reads `MYAPP_HOST` and `MYAPP_PORT`.

See the environment variable guide for more details.

### Config files with _@optique/config_

Use `bindConfig()` to fall back to a configuration file. The schema is validated using any [Standard Schema]-compatible library (Zod, Valibot, ArkType):

```ts
import { z } from "zod";
import { bindConfig, createConfigContext } from "@optique/config";
import { object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

const configSchema = z.object({
  host: z.string().optional(),
  port: z.number().optional(),
});

const configContext = createConfigContext({ schema: configSchema });

const parser = object({
  config: withDefault(option("--config", string()), "config.json"),
  host: bindConfig(option("--host", string()), {
    context: configContext,
    key: "host",
    default: "localhost",
  }),
  port: bindConfig(option("--port", integer()), {
    context: configContext,
    key: "port",
    default: 3000,
  }),
});

const result = await runAsync(parser, {
  contexts: [configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});
```

Priority order: CLI argument > config file value > default value.

See the config file guide for more details.

[Standard Schema]: https://standardschema.dev/

### Inquirer.js prompts with _@optique/inquirer_

Use `prompt()` to show an interactive prompt when a value is not provided on the command line:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { prompt } from "@optique/inquirer";
import { run } from "@optique/run";

const parser = object({
  name: prompt(option("--name", string()), {
    type: "input",
    message: "Project name:",
  }),
  port: prompt(option("--port", integer()), {
    type: "number",
    message: "Port number:",
    default: 3000,
  }),
});

await run(parser);
```

When `--name` and `--port` are provided, the prompts are skipped. Otherwise, the user sees Inquirer.js prompts.

See the Inquirer.js prompt guide for more details.

### Composing multiple sources

These integrations compose naturally. Wrapping order determines fallback priority:

```ts
// CLI > environment > config > interactive prompt
prompt(bindEnv(bindConfig(option("--host", string()), { ... }), { ... }), { ... })
```

See the [cookbook](#combining-with-interactive-prompts) for a complete example.

## Testing your CLI

A CLI can be tested at more than one depth, and choosing the depth is most of the work. Checking that `--timeout 10000` becomes the number `10000` does not require rendering help text or starting a process, and checking what `--help` prints does not require running the code that consumes the parsed value. The _@optique/testing_ package gives each of those boundaries its own entry point, so the scope of a test is visible from its import: _@optique/testing/parser_ for a parser alone, _@optique/testing/run_ for what the runner writes and how it exits, _@optique/testing/discover_ for command dispatch, and _@optique/testing/cli_ for a real entry point in a child process.

The narrowest layer runs the parser over a complete argument list and hands the outcome back as a value. Nothing is rendered and nothing exits, so the assertions are about the data your parser produces. Here is the `test` command from the build tool above:

```ts
import assert from "node:assert/strict";
import { object } from "@optique/core/constructs";
import { optional, withDefault } from "@optique/core/modifiers";
import { command, constant, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { parseArgsSync } from "@optique/testing/parser";

const testCommand = command(
  "test",
  object({
    action: constant("test"),
    watch: optional(option("-w", "--watch")),
    coverage: optional(option("--coverage")),
    pattern: optional(option("--pattern", string())),
    timeout: withDefault(option("--timeout", integer({ min: 1 })), 5000),
  }),
);

const result = parseArgsSync(testCommand, ["test", "--coverage", "--timeout", "10000"]);

if (result.success) {
  assert.equal(result.value.timeout, 10000);
  assert.ok(result.value.coverage);
} else {
  assert.fail(`Unexpected failure: ${result.remainingArgs.join(" ")}`);
}
```

Use `parseArgsSync()` for synchronous parsers and `parseArgs()` when a parser may be asynchronous. Both return failures as values instead of throwing, so a test can assert on the error the same way it asserts on a success.

Once help text is what you care about, move one layer out. `captureRun()` runs what `run()` runs, but writes into strings and records the exit code instead of touching process streams:

```ts
import { object } from "@optique/core/constructs";
import { optional, withDefault } from "@optique/core/modifiers";
import { command, constant, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

const testCommand = command(
  "test",
  object({
    action: constant("test"),
    watch: optional(option("-w", "--watch")),
    coverage: optional(option("--coverage")),
    pattern: optional(option("--pattern", string())),
    timeout: withDefault(option("--timeout", integer({ min: 1 })), 5000),
  }),
);
import assert from "node:assert/strict";
import { captureRun } from "@optique/testing/run";

const result = await captureRun(testCommand, {
  args: ["test", "--help"],
  programName: "build-tool",
  help: "option",
  colors: false,
  maxWidth: 80,
});

assert.equal(result.kind, "exited");
assert.match(result.stdout, /--coverage/);
assert.equal(result.stderr, "");
```

Setting `colors` and `maxWidth` explicitly matters here. Without them the runner keeps its usual defaults, which depend on the test process's terminal and environment variables, and the rendered text differs between your machine and CI.

Command dispatch and full process behavior have their own layers, which the [testing guide](#testing) covers along with the one rule that catches people out: output written directly through `console.log()` or `print()` bypasses the in-process captures, so asserting on it needs a child process.

## Next steps

For a complete executable, follow the [file inspection example]. It connects static `runProgram()` registration and resource hooks to tests, Bash completion, an offline npm package, and a standalone executable.

You now have a solid foundation for building CLI applications with Optique. Here are some directions to explore next:

- [Cookbook](#cli-patterns-cookbook): Practical recipes for common patterns like mutually exclusive options, dependent flags, and integration examples
- [Command discovery](#command-discovery): File-based command modules and static `runProgram({ commands })` registration for CLIs that have outgrown a single parser file
- [Concept guides](#primitive-parsers): Deep dives into primitives, value parsers, combinators, shell completion, and man page generation
- Integration packages: environment variables, config files, Inquirer.js prompts, Zod/Valibot, Git references, Temporal dates
- Why Optique?: The design philosophy behind parser combinators

[file inspection example]: https://github.com/dahlia/optique/tree/main/examples/file-inspect

# Primitive parsers

Primitive parsers are the foundational building blocks of Optique. They handle the most basic elements of command-line interfaces: flags, options, positional arguments, and subcommands. Unlike higher-level combinators that compose multiple parsers together, primitives interact directly with the command-line input, consuming and validating individual pieces.

Understanding primitive parsers is essential because they form the core of every CLI parser you'll build. Whether you're creating a simple utility with a single flag or a complex multi-command application, you'll combine these primitives to express your CLI's structure and behavior.

Each primitive parser follows Optique's consistent design principles: they are type-safe, composable, and provide clear error messages when parsing fails. The type system automatically infers the result types, so you get full type safety without manual type annotations.

## `constant()` parser

The `constant()` parser always succeeds without consuming any input and produces a fixed value. While this might seem trivial, it plays a crucial role in creating discriminated unions that allow TypeScript to distinguish between different parsing alternatives.

```ts
import { constant } from "@optique/core/primitives";

// Always produces the string "add" without consuming input
const addCommand = constant("add");

// Can produce any type of constant value
const defaultPort = constant(8080);
const defaultConfig = constant({ debug: false, verbose: true });
```

The `constant()` parser is particularly important when building subcommands or mutually exclusive options. It provides the discriminator field that enables type-safe pattern matching:

```ts
import { object, or } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = or(
  command(
    "add",
    object({
      type: constant("add"),
      file: option("-f", "--file", string()),
    }),
  ),
  command(
    "remove",
    object({
      type: constant("remove"),
      force: option("--force"),
    }),
  ),
);

// TypeScript can now distinguish between the two commands
const result = parse(parser, ["add", "--file", "example.txt"]);
if (result.success && result.value.type === "add") {
  // TypeScript knows this is the "add" command result
  console.log(`Adding file: ${result.value.file}.`);
} else if (result.success && result.value.type === "remove") {
  // TypeScript knows this is the "remove" command result
  console.log(`Force remove: ${result.value.force}.`);
}
```

The `constant()` parser has the lowest priority (0), meaning it never interferes with other parsers that need to consume input.

## `fail()` parser

The `fail<T>()` parser always fails without consuming any input. It is the counterpart to `constant()`: while `constant(value)` always succeeds and produces a value, `fail<T>()` always fails.

At the type level, `fail<T>()` is declared to produce a value of type `T`, so it composes naturally with any parser that expects `Parser<"sync", T, …>`. At runtime, however, it never succeeds on its own.

```ts
import { fail } from "@optique/core/primitives";

// Declared to produce string, but always fails at runtime
const alwaysFails = fail<string>();
```

### Relationship to `constant()`

| Trait          | `constant(value)`   | `fail<T>()`       |
| -------------- | ------------------- | ----------------- |
| Succeeds?      | Always              | Never             |
| Input consumed | 0 tokens            | 0 tokens          |
| Priority       | 0                   | 0                 |
| Primary use    | Discriminator field | Config-only value |

### Use with `bindConfig()`

The primary use case for `fail<T>()` is as the inner parser for `bindConfig()` when a value should come _only_ from a config file—never from a CLI flag or positional argument. Because `fail()` always fails, `bindConfig()` always falls back to the config file (or the supplied default):

```ts
import { z } from "zod";
import { bindConfig, createConfigContext } from "@optique/config";
import { fail } from "@optique/core/primitives";

const configSchema = z.object({
  timeout: z.number(),
});

const configContext = createConfigContext({ schema: configSchema });

// No CLI flag for timeout — it only comes from the config file or default
const timeoutParser = bindConfig(fail<number>(), {
  context: configContext,
  key: "timeout",
  default: 30,
});
```

See _Config file support_ for a complete example.

### Why not `constant()` instead?

`constant(value)` cannot be used for this purpose because it always _succeeds_, causing `bindConfig()` to treat it as a provided CLI value and skip the config file fallback entirely. `fail()` must always fail so that `bindConfig()` knows to look up the value from the config.

## `option()` parser

The `option()` parser handles command-line options in various formats: long options (`--verbose`), short options (`-v`), combined short options (`-abc`), and options with values (`--port=8080` or `--port 8080`).

### Boolean flags

When no [value parser](#value-parsers) is provided, `option()` creates a Boolean flag that returns `true` when present and `false` when absent:

```ts
import { option } from "@optique/core/primitives";

// Boolean flag with short and long form
const verbose = option("-v", "--verbose");

// Multiple option names are supported
const help = option("-h", "--help", "-?");
```

### Options with values

When a [value parser](#value-parsers) is provided, the option expects and validates a value:

```ts
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

// String option
const name = option("-n", "--name", string());

// Integer option with validation
const port = option("-p", "--port", integer({ min: 1, max: 0xffff }));

// Option with custom metavar for help text
const config = option("-c", "--config", string({ metavar: "FILE" }));
```

### Supported option formats

The `option()` parser recognizes multiple input formats:

Space-separated : `-p 8080`, `--port 8080`

Equals-separated : `--port=8080`, `-port=8080`

Java-style : `-port 8080`

DOS-style : `/port:8080`

Bundled short options : `-abc` (equivalent to `-a -b -c` for Boolean flags)

### Attached short-option values

_This feature is available since Optique 1.4.0._

Write `-p8080` for `-p 8080` when `-p` takes a value. The option can also follow flags in a bundle: `-abp8080` is equivalent to `-a -b -p 8080`. These forms also work with Unicode short names such as `-é`.

Short-option bundles are read from left to right. When an option takes a value, the entire remaining suffix is its value; if the suffix is empty, the next argument supplies the value. For example, `-pn 5` gives `-p` the value `"n"`, not `"5"`. Invalid values produce a value error rather than another attempt to split the bundle. A declared numeric flag such as `-5` does not change the meaning of `-p5` when `-p` takes a value.

The suffix is literal: `-p=8080` supplies `"=8080"`, and `-p-5` supplies `"-5"`. Use `--port=8080` for an equals-separated value. A bare `-p` requires the next argument, which can be an empty string or even `--`; otherwise `--` ends option parsing as usual.

A declared single-dash name such as `-port`, or its `-port=8080` form, takes precedence over splitting it into `-p` and a value. This includes hidden names and names of options already used, which retain their duplicate-option errors. Names competing through `or()`/`longestMatch()` are considered together, while options inside a command become available only after entering that command. In `seq()`, reached names remain reserved, including children reachable by skipping an optional or completed child. Conditional candidates share names when the discriminator can be skipped; a branch committed by consuming input contributes its own names. Failed and empty probes keep candidate names reserved. A name does not reserve arbitrary extensions: `-portXYZ` can still give `-p` the value `"ortXYZ"`.

Value completion also accepts attached forms, such as `-fj`/`-xfj` for a `-f` option whose choices include `"json"`. Prefixes that could still name a longer option complete that name first. File values in attached forms keep native file completion: the option part, such as `-f` in `-fsrc/main.ts`, becomes the file suggestion's literal `prefix`, so shells match only the path and restore the option when inserting a candidate.

### Option ordering

The `option()` parser has high priority (10) to ensure options are matched before positional arguments.

### Option descriptions

You can provide descriptions for help text generation:

```ts
import { message } from "@optique/core/message";
import { option } from "@optique/core/primitives";
const parser = option("-v", "--verbose", {
  description: message`Enable verbose output for debugging`,
});
```

> [!TIP] Descriptions use Optique's [structured message system](#structured-messages) rather than plain strings. This provides consistent formatting and enables rich text with semantic components like option names and metavariables.

## `flag()` parser

_This API is available since Optique 0.3.0._

The `flag()` parser creates required Boolean flags that must be explicitly provided on the command line. Unlike `option()` which defaults to `false` when absent, `flag()` fails parsing entirely when not provided. This makes it ideal for scenarios where a flag's presence fundamentally changes the CLI's behavior or when implementing dependent options.

```ts
import { flag } from "@optique/core/primitives";

// A flag that must be explicitly provided
const force = flag("-f", "--force");

// Multiple names are supported
const confirm = flag("-y", "--yes", "--confirm");
```

### Key differences from `option()`

While both `flag()` and `option()` can create Boolean flags, they differ in how they handle absence:

```ts
import { parse } from "@optique/core/parser";
import { flag, option } from "@optique/core/primitives";

const optionParser = option("-v", "--verbose");
const flagParser = flag("-f", "--force");

// option() succeeds with false when not provided
const optionResult = parse(optionParser, []);
// => { success: true, value: false }

// flag() fails when not provided
const flagResult = parse(flagParser, []);
// => { success: false, error: "Expected an option, but got end of input." }
```

### Use cases for `flag()`

The `flag()` parser is particularly useful for:

Required confirmation flags : Operations that need explicit user confirmation

    ```ts
    import { object } from "@optique/core/constructs";
    import { argument, flag } from "@optique/core/primitives";
    import { string } from "@optique/core/valueparser";
    const deleteParser = object({
      confirm: flag("--yes-i-am-sure"),  // User must explicitly confirm
      target: argument(string()),
    });
    ```

Dependent options : When a flag's presence enables additional options

    ```ts
    import { object } from "@optique/core/constructs";
    import { withDefault } from "@optique/core/modifiers";
    import { flag, option } from "@optique/core/primitives";

    // When --advanced is not provided, parser fails and defaults are used
    const parser = withDefault(
      object({
        advanced: flag("--advanced"),
        maxThreads: option("--threads"),  // Only meaningful with --advanced
        cacheSize: option("--cache")      // Only meaningful with --advanced
      }),
      { advanced: false, maxThreads: false, cacheSize: false }
    );
    ```

Mode selection : When different flags trigger different parsing modes

    ```ts
    import { object } from "@optique/core/constructs";
    import { optional } from "@optique/core/modifiers";
    import { flag } from "@optique/core/primitives";
    const parser = object({
      interactive: optional(flag("-i", "--interactive")),
      batch: optional(flag("-b", "--batch")),
      daemon: optional(flag("-d", "--daemon"))
    });

    // At most one mode can be selected, enforced by application logic
    ```

### Flag descriptions

Like other parsers, `flag()` supports descriptions for help text:

```ts
import { message } from "@optique/core/message";
import { flag } from "@optique/core/primitives";
const parser = flag("-f", "--force", {
  description: message`Skip all confirmation prompts`,
});
```

The `flag()` parser has the same priority (10) as `option()` to ensure consistent option handling.

### Custom errors

_This option is available since Optique 1.4.0._

`errors.unexpectedValue` customizes the error for a value attached to a flag as `--name=value`, `-name=value` (a single-dash long name), or `/name:value`. It accepts a static `Message` or a function that receives the matched option name and the value after the separator, including an empty string:

```ts
import { message, optionName, value } from "@optique/core/message";
import { flag } from "@optique/core/primitives";

const verboseFlag = flag("--verbose", {
  errors: {
    unexpectedValue: (name, input) =>
      message`${optionName(name)} takes no value, got ${value(input)}.`,
  },
});
```

See [customizing parser error messages](#customizing-parser-error-messages) for the other error options.

Keep mismatch callbacks free of side effects. With [deferred mismatch diagnostics](#deferred-mismatch-diagnostics), a successful parse can discard mismatches without calling them.

## `negatableFlag()` parser

_This API is available since Optique 1.1.0._

The `negatableFlag()` parser creates a required Boolean choice between a positive flag and a negative flag. It returns `true` when the positive flag is provided and `false` when the negative flag is provided. If neither flag is present, parsing fails unless you wrap it with `optional()` or `withDefault()`.

This is useful for settings whose default can vary at runtime, but where users still need an explicit command-line override in either direction:

```ts
import { withDefault } from "@optique/core/modifiers";
import { message } from "@optique/core/message";
import { negatableFlag } from "@optique/core/primitives";
declare function detectColorSupport(): boolean;
const color = withDefault(
  negatableFlag(
    {
      positive: "--color",
      negative: "--no-color",
    },
    {
      description: message`Force-enable or force-disable colored output.`,
    },
  ),
  () => detectColorSupport(),
  { message: message`auto` },
);
```

When used without a wrapper, one of the two flags is required:

```ts
import { parse } from "@optique/core/parser";
import { negatableFlag } from "@optique/core/primitives";

const parser = negatableFlag({
  positive: "--color",
  negative: "--no-color",
});

parse(parser, ["--color"]); // => { success: true, value: true }
parse(parser, ["--no-color"]); // => { success: true, value: false }
parse(parser, []); // => { success: false, ... }
```

### Aliases and help output

Each side can have aliases. In help output, Optique renders the positive and negative names in one entry because they control the same Boolean value:

```ts
import { message } from "@optique/core/message";
import { negatableFlag } from "@optique/core/primitives";
const color = negatableFlag(
  {
    positive: ["-c", "--color"],
    negative: "--no-color",
  },
  {
    description: message`Control colored output.`,
  },
);
```

The same option name cannot appear twice, or appear on both sides. Repeating the same side on the command line is treated as a duplicate, while using both the positive and negative flags is treated as a conflict.

### Optional and defaulted negatable flags

Wrap `negatableFlag()` with `optional()` when absence should mean “no explicit override”:

```ts
import { optional } from "@optique/core/modifiers";
import { negatableFlag } from "@optique/core/primitives";

const colorOverride = optional(
  negatableFlag({
    positive: "--color",
    negative: "--no-color",
  }),
);
```

Use `withDefault()` when you always want a concrete Boolean. The default value can be computed lazily, which makes runtime-dependent defaults explicit:

```ts
import { withDefault } from "@optique/core/modifiers";
import { negatableFlag } from "@optique/core/primitives";
declare function shouldUseColor(): boolean;
const color = withDefault(
  negatableFlag({
    positive: "--color",
    negative: "--no-color",
  }),
  () => shouldUseColor(),
);
```

### Custom errors

`negatableFlag()` accepts custom error messages for missing flags, duplicate uses, conflicts, unexpected joined values, and no-match suggestions:

```ts
import { message, text } from "@optique/core/message";
import { negatableFlag } from "@optique/core/primitives";
const color = negatableFlag(
  {
    positive: "--color",
    negative: "--no-color",
  },
  {
    errors: {
      missing: (positive, negative) => message`Pass ${text(positive[0])} or ${text(negative[0])}.`,
      conflict: (previous, next) =>
        message`${text(previous)} and ${text(next)} cannot be used together.`,
    },
  },
);
```

## `argument()` parser

The `argument()` parser handles positional arguments—values that appear in specific positions on the command line without option flags. Positional arguments are essential for intuitive CLI design, as users expect commands like `cp source.txt dest.txt` rather than `cp --source source.txt --dest dest.txt`.

```ts
import { argument } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

// Single positional argument
const filename = argument(string({ metavar: "FILE" }));

// Argument with validation
const port = argument(integer({ min: 1, max: 0xffff, metavar: "PORT" }));
```

The `argument()` parser automatically handles the `--` separator, which conventionally signals the end of options. Arguments after `--` are treated as positional arguments even if they look like options:

```bash
# Both "file" arguments are treated as positional arguments
$ myapp --verbose -- --file1 --file2
```

### Argument ordering

Arguments are consumed in the order they appear, and the parser will fail if it encounters an option where it expects a positional argument:

```ts
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  input: argument(string({ metavar: "INPUT" })),
  output: argument(string({ metavar: "OUTPUT" })),
  verbose: option("-v", "--verbose"),
});

// Valid: myapp input.txt output.txt -v
// Invalid: myapp -v input.txt  (expects INPUT but got option)
```

The `argument()` parser has medium priority (5) to ensure it runs after options but before lower-priority parsers.

### Argument descriptions

You can provide descriptions for help text generation:

```ts
import { message } from "@optique/core/message";
import { argument } from "@optique/core/primitives";
import { path } from "@optique/run/valueparser";
const parser = argument(path(), {
  description: message`The file where data are read from.`,
});
```

> [!TIP] Like option descriptions, argument descriptions use the [structured message system](#structured-messages) for consistent formatting and rich text capabilities.

## `command()` parser

The `command()` parser enables building `git`-like CLI interfaces with subcommands. It matches a specific command name and then applies an inner parser to the remaining arguments.

```ts
import { object, or } from "@optique/core/constructs";
import { command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const addCommand = command(
  "add",
  object({
    file: option("-f", "--file", string()),
    all: option("-A", "--all"),
  }),
);

const removeCommand = command(
  "remove",
  object({
    force: option("--force"),
    recursive: option("-r", "--recursive"),
  }),
);

const parser = or(addCommand, removeCommand);
```

### Command priority and matching

The `command()` parser has the highest priority (15) to ensure subcommands are matched before other parsers attempt to process the input. This prevents conflicts where option parsers might try to interpret command names as invalid options.

```ts
import { object, or } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const addCommand = command(
  "add",
  object({
    file: option("-f", "--file", string()),
    all: option("-A", "--all"),
  }),
);

const removeCommand = command(
  "remove",
  object({
    force: option("--force"),
    recursive: option("-r", "--recursive"),
  }),
);

const parser = or(addCommand, removeCommand);
// Command matching happens first
const result = parse(parser, ["add", "--file", "example.txt"]);
// 1. "add" matches the command name
// 2. Remaining ["--file", "example.txt"] is passed to the inner parser
```

### Command descriptions

Commands support descriptions for help text generation:

```ts
import { message } from "@optique/core/message";
import { command, constant } from "@optique/core/primitives";
const innerParser = constant(1);
const addCommand = command("add", innerParser, {
  description: message`Add files to the project`,
});
```

> [!TIP] Command descriptions also use the [structured message system](#structured-messages), enabling rich descriptions with semantic components for better help text formatting.

### Command aliases

Use `aliases` when a command should accept shorter or legacy names while keeping one canonical display name:

```ts
import { object } from "@optique/core/constructs";
import { command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const installCommand = command(
  "install",
  object({
    packageName: option("--package", string()),
  }),
  {
    aliases: ["i"],
  },
);
```

Aliases parse exactly like the canonical command name. They are suggested by shell completion, but by default usage and help output continue to show only the canonical name. This keeps the public help text focused on the preferred command name without requiring a duplicate hidden command branch.

#### Showing aliases in help

_This feature is available since Optique 1.4.0._

To let users discover aliases from help, set `showAliases` on the command. Its entry in command lists then gets an annotation after the description:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const installCommand = command(
  "install",
  object({
    packageName: option("--package", string()),
  }),
  {
    aliases: ["i", "add"],
    showAliases: true,
    description: message`Install a package.`,
  },
);
```

```text
  install                     Install a package. (aliases: i, add)
```

To show the aliases of every command at once, pass `showAliases` to the runner instead; see [alias display](#alias-display). A command's own `showAliases` always takes precedence over the runner option, so `showAliases: false` keeps a particular command's aliases hidden even when the runner shows the others. The setting applies only to that command's entry, not to its subcommands, and usage lines always show the canonical name.

Command aliases share the command namespace with sibling commands in alternative-style compositions. Optique throws a `TypeError` when a command name or alias collides with another command name or alias among active siblings in `or()`, `longestMatch()`, `object()`, or `merge()`.

Ordered compositions such as `tuple()` and `seq()` are different: their child parsers are positional parts of the same command line, not alternative commands at one position. In those parsers, the same command name or alias can appear in more than one child when the grammar intentionally expects the command token more than once.

### Command usage lines

For command help pages, you can override the usage tail with `usageLine`. This is useful for large nested command trees where you want a compact usage line like `myapp config ...`.

```ts
import { object, or } from "@optique/core/constructs";
import { command } from "@optique/core/primitives";
const configCommands = or(
  command("get", object({})),
  command("set", object({})),
  command("list", object({})),
);

const config = command("config", configCommands, {
  usageLine: [{ type: "ellipsis" }],
});
```

You can also use a callback to derive the usage line from the default tail:

```ts
import type { Usage } from "@optique/core/usage";
import { object, or } from "@optique/core/constructs";
import { command } from "@optique/core/primitives";
const configCommands = or(command("get", object({})), command("set", object({})));

const config = command("config", configCommands, {
  usageLine: (defaultUsageLine: Usage) => {
    // Keep this command concise in help output
    return [{ type: "ellipsis" }];
  },
});
```

The `ellipsis` term is display-only. It does not change parsing behavior or shell completion.

### Command usage visibility

_This API is available since Optique 1.4.0._

`showUsage` on `command()` can override the runner's usage visibility for that command and its descendants. This lets root help omit the synopsis while subcommand help keeps it:

```ts
import { or } from "@optique/core/constructs";
import { command, option } from "@optique/core/primitives";
import { run } from "@optique/run";

const cli = or(
  command("build", option("--watch"), { showUsage: true }),
  command("test", option("--verbose"), { showUsage: true }),
);

run(cli, { help: "both", showUsage: false });
```

Here, `--help` hides the usage line, while `build --help` and `help build` show it. An omitted command setting inherits the nearest ancestor's explicit setting, then the runner's setting, with a final default of `true`. A child can set either `true` or `false` to override that inherited value. These settings also apply to full help above errors with `aboveError: "help"`; usage-only error preambles remain unchanged.

### Nested subcommands

You can nest commands multiple levels deep by using `command()` parsers as inner parsers:

```ts
import { object, or } from "@optique/core/constructs";
import { argument, command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const configCommands = or(
  command(
    "get",
    object({
      key: argument(string({ metavar: "KEY" })),
    }),
  ),
  command(
    "set",
    object({
      key: argument(string({ metavar: "KEY" })),
      value: argument(string({ metavar: "VALUE" })),
    }),
  ),
);

const parser = or(
  command("config", configCommands),
  command(
    "init",
    object({
      template: option("-t", "--template", string()),
    }),
  ),
);

// Usage: myapp config get database.url
// Usage: myapp config set database.url "postgres://localhost/mydb"
// Usage: myapp init --template react
```

## `passThrough()` parser

_This API is available since Optique 0.8.0._

The `passThrough()` parser collects unrecognized options and passes them through without validation. This is useful for building wrapper CLI tools that need to forward unknown options to an underlying tool or command.

> [!CAUTION] _Consider alternatives before using `passThrough()`._ This parser intentionally weakens Optique's strict parsing philosophy where “all input must be recognized.” While it enables legitimate wrapper/proxy tool patterns, it comes with significant trade-offs:
>
> - Typos in pass-through options won't be caught
> - No type safety for forwarded options
> - No shell completion support for pass-through options
> - Error messages become less helpful for users
>
> Before reaching for `passThrough()`, consider whether:
>
> - You can use the standard `--` separator to explicitly mark pass-through arguments (e.g., `mycli --debug -- --forwarded-opt`)
> - You can define the forwarded options explicitly for better type safety
> - Your use case truly requires capturing arbitrary unknown options

```ts
import { object } from "@optique/core/constructs";
import { option, passThrough } from "@optique/core/primitives";

const parser = object({
  debug: option("--debug"),
  extra: passThrough(),
});

// mycli --debug --foo=bar --baz=qux
// → { debug: true, extra: ["--foo=bar", "--baz=qux"] }
```

### Capture formats

The `passThrough()` parser supports three different capture formats, each with different trade-offs:

#### `"equalsOnly"` (default)

The safest and most predictable format. Only captures options in `--opt=val` format where the value is explicitly attached to the option name:

```ts
import { passThrough } from "@optique/core/primitives";
const parser = passThrough({ format: "equalsOnly" });

// Captures: --foo=bar, --baz=qux
// Does NOT capture: --foo bar, --verbose
```

This format has no ambiguity because the value is explicitly attached to the option name. Non-option arguments and space-separated values are not captured.

#### `"nextToken"`

A balanced choice that handles space-separated option values. When an unrecognized option starting with `-` is encountered, the parser also consumes the next token if it doesn't start with `-`:

```ts
import { passThrough } from "@optique/core/primitives";
const parser = passThrough({ format: "nextToken" });

// mycli --foo bar --baz qux
// → ["--foo", "bar", "--baz", "qux"]

// mycli --foo --bar
// → ["--foo", "--bar"] (--bar is a separate option, not a value)
```

This format covers most CLI styles while still being reasonably predictable.

#### `"greedy"`

Captures _all remaining tokens_ from the first unrecognized token onwards, regardless of whether they would match other parsers. Use [`seq()`](#seq-parser) to require a program name before capture can start:

```ts
import { seq } from "@optique/core/constructs";
import { map } from "@optique/core/modifiers";
import { argument, command, passThrough } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = command(
  "exec",
  map(
    seq(argument(string({ metavar: "PROGRAM" })), passThrough({ format: "greedy" })),
    ([program, args]) => ({ program, args }),
  ),
);

// myproxy exec my-program --help
// → { program: "my-program", args: ["--help"] }
```

With built-in help enabled, `myproxy exec --help` displays the wrapper's help, while `myproxy exec my-program --help` forwards `--help` to the program. See the [wrapper recipe](#subcommand-specific-pass-through) for a complete example with wrapper options and help enabled.

An immediate `--` after `PROGRAM` is consumed by `seq()` as an options terminator before greedy capture starts. A `--` after capture has started is included in `args`.

> [!CAUTION] Once greedy capture starts, all remaining tokens are consumed, including `--help`. Built-in help does not reinterpret consumed tokens. Field order in `object()` does not delay capture; use `seq()` to require another parser to match before capture starts.

### Priority

The `passThrough()` parser has the _lowest priority_ (−10) among all parsers to ensure explicit parsers always match first:

- _Priority 15_: `command()` parsers
- _Priority 10_: `option()`, `flag()`, and `negatableFlag()` parsers
- _Priority 5_: `argument()` parsers
- _Priority 0_: `constant()` and `fail()` parsers
- _Priority −10_: `passThrough()` parsers

This priority system ensures that your recognized options (like `--debug` in the example above) are always processed correctly, with only truly unrecognized options going to `passThrough()`.

### Options terminator

The `passThrough()` parser respects the `--` options terminator in `"equalsOnly"` and `"nextToken"` modes. After `--`, options are no longer captured:

```ts
import { object } from "@optique/core/constructs";
import { multiple } from "@optique/core/modifiers";
import { argument, option, passThrough } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  debug: option("--debug"),
  extra: passThrough(),
  files: multiple(argument(string())),
});

// mycli --debug --foo=bar -- --not-an-option file.txt
// → { debug: true, extra: ["--foo=bar"], files: ["--not-an-option", "file.txt"] }
```

In `"greedy"` mode, the parser still captures tokens after `--` since its purpose is to pass everything through.

## Parser priority and state management

### Priority system

Optique uses a priority system to determine the order in which parsers are applied when multiple parsers are available. This ensures that more specific parsers (like commands) are tried before more general ones (like arguments):

- _Priority 15_: `command()` parsers
- _Priority 10_: `option()`, `flag()`, and `negatableFlag()` parsers
- _Priority 5_: `argument()` parsers
- _Priority 0_: `constant()` and `fail()` parsers
- _Priority −10_: `passThrough()` parsers

Higher priority parsers are always tried first, which prevents ambiguous parsing situations and ensures predictable behavior. The `passThrough()` parser has the lowest priority to ensure it only captures truly unrecognized options.

### State management

Each primitive parser manages its own internal state during the parsing process. The state tracks whether the parser has been invoked, what values have been consumed, and any validation results.

For example, an `option()` parser's state might be:

- `undefined`: Option not yet encountered
- `{ success: true, value: "hello" }`: Option successfully parsed with value
- `{ success: false, error: "Invalid value" }`: Option encountered but value parsing failed

This state management enables features like preventing duplicate options, validating that required arguments are provided, and generating helpful error messages.

### Error handling

When primitive parsers encounter invalid input, they return detailed error messages that help users understand what went wrong:

```ts
// Parsing ["--port", "invalid"] with integer value parser
{
  success: false,
  error: "Expected a valid integer, but got invalid."
}
```

```ts
// Parsing ["--missing-option"] where no parser matches
{
  success: false,
  error: "No matched option for --missing-option."
}
```

The error messages are designed to be user-friendly while providing enough detail for developers to understand parsing failures.

## Working with primitive parsers

### Single primitive usage

You can use primitive parsers directly for simple CLI applications:

```ts
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const nameParser = option("--name", string());
const result = parse(nameParser, ["--name", "Alice"]);

if (result.success) {
  console.log(`Hello, ${result.value}!`);
} else {
  console.error(result.error);
}
```

### Combining primitives

More commonly, you'll combine multiple primitive parsers using [structural combinators](#construct-combinators) like `object()`:

```ts
import { object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

const parser = object({
  input: argument(string({ metavar: "INPUT" })),
  output: option("-o", "--output", string({ metavar: "OUTPUT" })),
  port: option("-p", "--port", integer({ min: 1, max: 0xffff })),
  verbose: option("-v", "--verbose"),
});

type Result = InferValue<typeof parser>;

// TypeScript automatically infers the result type!
```

### Common patterns

#### Required vs optional

By default, `option()` and `argument()` parsers are required—parsing fails if they're not provided. Use [modifying combinators](#modifying-combinators) like `optional()` or `withDefault()` to make them optional:

```ts
import { object } from "@optique/core/constructs";
import { optional, withDefault } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

const parser = object({
  input: argument(string()), // Required
  output: optional(option("-o", string())), // Optional (returns string | undefined)
  port: withDefault(option("-p", integer()), 8080), // Optional with default
});
```

#### Multiple occurrences

Use the `multiple()` combinator to allow repeated options or arguments:

```ts
import { object } from "@optique/core/constructs";
import { multiple } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  files: multiple(argument(string())), // Multiple files
  includes: multiple(option("-I", string())), // Multiple -I options
});
```

## Hidden parsers

All primitive parsers—`option()`, `flag()`, `negatableFlag()`, `argument()`, `command()`, and `passThrough()`—support a `hidden` option:

- `true`: hide from usage, help entries, shell completions, and “Did you mean?” suggestions
- `"usage"`: hide from usage only
- `"doc"`: hide from help entries only
- `"help"`: hide from usage and help entries, but keep shell completions and “Did you mean?” suggestions

Hidden parsers remain fully functional for parsing.

`group()`, `object()`, and `merge()` also support `hidden` with the same values. When both a wrapper parser and an inner primitive specify `hidden`, restrictions are combined as a union.

### When to use hidden parsers

Hidden parsers are useful for:

- _Deprecated options_: Keep old options working for backward compatibility while hiding them from new users
- _Internal debugging flags_: Options that developers need but shouldn't be exposed in user-facing documentation
- _Experimental features_: Try out new options without committing to documenting them
- _Alias consolidation_: Hide less-preferred forms while keeping them functional

### Examples

```ts
import { group, object, or } from "@optique/core/constructs";
import { argument, command, flag, option, passThrough } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

// Hidden option (deprecated)
const parser1 = object({
  output: option("-o", "--output", string()),
  // Keep old --out working but hide it from all user discovery
  outputLegacy: option("--out", string(), { hidden: true }),
});

// Hidden flag (debugging)
const parser2 = object({
  verbose: flag("-v", "--verbose"),
  // Internal debugging flag
  trace: flag("--trace-internal", { hidden: true }),
});

// Hidden command (experimental)
const commands = or(
  command("build", object({ mode: option("--mode", string()) })),
  command("test", object({ watch: flag("--watch") })),
  // Experimental command not yet documented
  command(
    "experimental-deploy",
    object({
      target: argument(string()),
    }),
    { hidden: true },
  ),
);

// Hidden argument (internal)
const parser3 = object({
  file: argument(string()),
  // Debug parameter not shown in usage
  debugLevel: argument(integer(), { hidden: true }),
});

// Hide global options from usage lines, but keep them in help
const parser4 = group(
  "Global",
  object({
    verbose: flag("-v", "--verbose"),
    config: option("--config", string()),
  }),
  { hidden: "usage" },
);

// Keep an option undocumented, but discoverable via completion
const parser5 = object({
  profile: option("--profile", string()),
  debugTransport: option("--debug-transport", string(), { hidden: "help" }),
});
```

Hidden parsers still parse input normally. Users who know about them can still use them:

```bash
# These all work, even though they're hidden
myapp --out output.txt       # Hidden legacy option
myapp --trace-internal       # Hidden debug flag
myapp experimental-deploy    # Hidden command
```

These patterns demonstrate how primitive parsers serve as the foundation for more complex CLI structures, providing the building blocks that higher-level combinators orchestrate into complete parsing solutions.

# Value parsers

Value parsers are the specialized components responsible for converting raw string input from command-line arguments into strongly-typed values. While command-line arguments are always strings, your application needs them as numbers, URLs, file paths, or other typed values. Value parsers handle this critical transformation and provide validation at parse time.

The philosophy behind Optique's value parsers is “fail fast, fail clearly.” Rather than letting invalid data flow through your application and cause mysterious errors later, value parsers validate input immediately when parsing occurs. When validation fails, they provide clear, actionable error messages that help users understand what went wrong and how to fix it.

Every value parser implements the `ValueParser<M, T>` interface, which defines how to parse strings into values of type `T` and how to format those values back into strings for help text. This consistent interface makes value parsers composable and allows you to create custom parsers that integrate seamlessly with Optique's type system.

### Parser catalog

| Parser                           | Module                     | Return type                    | Description                                         |
| -------------------------------- | -------------------------- | ------------------------------ | --------------------------------------------------- |
| `string()`                       | _@optique/core_            | `string`                       | Any string, with optional pattern validation        |
| `regExp()`                       | _@optique/core_            | `RegExp`                       | Regular expression source with fixed flags          |
| `keyValue()`                     | _@optique/core_            | readonly `[key, value]`        | Key–value pair such as `KEY=VALUE`                  |
| `integer()`                      | _@optique/core_            | `number` or `bigint`           | Integer with range validation                       |
| `float()`                        | _@optique/core_            | `number`                       | Floating-point number                               |
| `fileSize()`                     | _@optique/core_            | `number` or `bigint`           | Human-readable data size (bytes)                    |
| `color()`                        | _@optique/core_            | `Color`                        | CSS color (hex, rgb, hsl, or named)                 |
| `choice()`                       | _@optique/core_            | string or number literal union | Enumerated values                                   |
| `biject()`                       | _@optique/core_            | mapped value type              | One-to-one string-to-value choices                  |
| `transform()`                    | _@optique/core_            | mapped value type              | Reversible value parser transformation              |
| `normalizeInput()`               | _@optique/core_            | wrapped parser's value type    | Normalize raw input before validation               |
| `withSuggestions()`              | _@optique/core_            | wrapped parser's value type    | Attach completion candidates to a parser            |
| `firstOf()`                      | _@optique/core_            | union of constituent types     | First-match union of value parsers                  |
| `json()`                         | _@optique/core_            | `Json`                         | Any JSON value, with optional root type restriction |
| `cron()`                         | _@optique/core_            | `CronExpression`               | Cron schedule expression                            |
| `url()`                          | _@optique/core_            | `URL`                          | URL with protocol filtering                         |
| `origin()`                       | _@optique/core_            | `URL`                          | Web origin (scheme, host, port)                     |
| `locale()`                       | _@optique/core_            | `Intl.Locale`                  | BCP 47 locale identifier                            |
| `uuid()`                         | _@optique/core_            | `string`                       | UUID with RFC 9562 validation                       |
| `semVer()`                       | _@optique/core_            | `SemVerString` or `SemVer`     | Semantic Versioning 2.0.0                           |
| `port()`                         | _@optique/core_            | `number` or `bigint`           | TCP/UDP port number                                 |
| `ipv4()`                         | _@optique/core_            | `string`                       | IPv4 address with restrictions                      |
| `ipv6()`                         | _@optique/core_            | `string`                       | IPv6 address                                        |
| `ip()`                           | _@optique/core_            | `string`                       | IPv4 or IPv6 address                                |
| `cidr()`                         | _@optique/core_            | `string`                       | CIDR notation                                       |
| `hostname()`                     | _@optique/core_            | `string`                       | DNS hostname                                        |
| `domain()`                       | _@optique/core_            | `string`                       | DNS domain with TLD validation                      |
| `email()`                        | _@optique/core_            | `string`                       | Email address                                       |
| `socketAddress()`                | _@optique/core_            | `{ host, port }`               | Host:port pair                                      |
| `portRange()`                    | _@optique/core_            | `{ start, end }`               | Port range                                          |
| `macAddress()`                   | _@optique/core_            | `string`                       | MAC-48 address                                      |
| `path()`                         | _@optique/run_             | `string`                       | File/directory path with existence checks           |
| `gitBranch()`, `gitTag()`, etc.  | _@optique/git_             | `string`                       | Git references                                      |
| `instant()`, `plainDate()`, etc. | _@optique/temporal_        | Temporal types                 | Temporal dates/times                                |
| `standardSchema()`               | _@optique/standard-schema_ | schema output                  | Standard Schema                                     |
| `zod()`                          | _@optique/zod_             | schema output                  | Zod schema                                          |
| `valibot()`                      | _@optique/valibot_         | schema output                  | Valibot schema                                      |

## `string()` parser

The `string()` parser is the most basic value parser—it accepts any string input and performs optional pattern validation. While all command-line arguments start as strings, the `string()` parser provides a way to explicitly document that you want string values and optionally validate their format.

```ts
import { string } from "@optique/core/valueparser";

// Basic string parser
const name = string();

// String with custom metavar for help text
const hostname = string({ metavar: "HOST" });

// String with pattern validation
const identifier = string({
  metavar: "ID",
  pattern: /^[a-zA-Z][a-zA-Z0-9_]*$/,
});
```

### Pattern validation

The optional `pattern` parameter accepts a regular expression that the input must match:

```ts
import { string } from "@optique/core/valueparser";
// Email-like pattern
const email = string({
  pattern: /^[^@]+@[^@]+\.[^@]+$/,
  metavar: "EMAIL",
});

// Semantic version pattern
const version = string({
  pattern: /^\d+\.\d+\.\d+$/,
  metavar: "VERSION",
});
```

When pattern validation fails, the parser provides a clear error message indicating what pattern was expected:

```bash
$ myapp --version 1.2
Error: Expected a string matching pattern ^\d+\.\d+\.\d+$, but got 1.2.
```

The `string()` parser uses `"STRING"` as its default metavar, which appears in help text to indicate what kind of input is expected.

## `regExp()` parser

_This API is available since Optique 1.3.0._

The `regExp()` parser compiles a command-line value as the source of a JavaScript [`RegExp`]. It returns a `RegExp` object instead of the original string, so the pattern is ready to use after parsing.

```ts
import { regExp } from "@optique/core/valueparser";

const pattern = regExp();
const insensitivePattern = regExp({ flags: "iu" });

const result = insensitivePattern.parse("^café$");
if (result.success) {
  result.value.test("CAFÉ"); // true
}
```

The parser treats the entire input token as the source. It does not interpret slash-delimited notation, so `/foo/i` matches that literal text rather than creating the source `foo` with the `i` flag. Set fixed flags when constructing the parser instead:

```ts
import { regExp } from "@optique/core/valueparser";

const pattern = regExp({
  flags: "giu",
  metavar: "PATTERN",
});
```

Invalid, duplicate, and incompatible flags throw a `SyntaxError` immediately when `regExp()` is called. An invalid input source produces a normal parse failure. Customize that failure with `errors.invalidRegExp`:

```ts
import { message } from "@optique/core/message";
import { regExp } from "@optique/core/valueparser";

const pattern = regExp({
  errors: {
    invalidRegExp: (input) => message`Invalid search pattern: ${input}.`,
  },
});
```

`format()` returns the value's `RegExp.source`; flags remain part of the parser's fixed configuration. The default metavar is `"REGEXP"`.

> [!CAUTION] `regExp()` only checks whether the source compiles. It cannot determine whether a pattern is safe to execute. Untrusted patterns can cause Regular Expression Denial of Service (ReDoS) through excessive backtracking when matched. Limit pattern and subject lengths, execute matches in an environment that can be terminated, or use a linear-time regular expression engine.

[`RegExp`]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp

## `keyValue()` parser

_This API is available since Optique 1.1.0._

The `keyValue()` parser accepts a single command-line value shaped like `KEY=VALUE` and returns a readonly tuple. It is useful for Docker-style environment variables, Kubernetes or Helm `--set` values, build-time defines, labels, and other repeated configuration overrides.

```ts
import { object } from "@optique/core/constructs";
import { map, multiple } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { keyValue } from "@optique/core/valueparser";

const parser = object({
  env: map(multiple(option("-e", "--env", keyValue())), (pairs) => Object.fromEntries(pairs)),
  set: map(multiple(option("--set", keyValue())), (pairs) => Object.fromEntries(pairs)),
});
```

By default, `keyValue()`:

- uses `=` as the separator;
- rejects input without the separator;
- rejects an empty key such as `=VALUE`;
- allows an empty value such as `KEY=`;
- splits repeated separators at the first separator, so `A=B=C` becomes `["A", "B=C"]`;
- does not trim whitespace.

Use `separator` for other key–value styles and `split: "last"` when the last separator should divide the key from the value:

```ts
import { keyValue } from "@optique/core/valueparser";

const label = keyValue({ separator: ":" });
const override = keyValue({ split: "last" });

const labelResult = label.parse("app:web");
labelResult;

const overrideResult = override.parse("image.repository=ghcr.io=example/app");
// Parsed as ["image.repository=ghcr.io", "example/app"].
overrideResult;
```

The `key` and `value` options accept normal value parsers. Their result types are preserved in the tuple, so a constrained key or numeric value remains visible to TypeScript:

```ts
import { choice, integer, keyValue } from "@optique/core/valueparser";

const portSetting = keyValue({
  key: choice(["port"] as const),
  value: integer({ min: 1, max: 65535 }),
});

const parsed = portSetting.parse("port=5432");
if (parsed.success) {
  parsed.value;
}
```

For string policies, use child `string()` parsers:

```ts
import { keyValue, string } from "@optique/core/valueparser";

const label = keyValue({
  key: string({
    metavar: "KEY",
    pattern: /^[a-z][a-z0-9_.-]*$/,
  }),
  value: string({ metavar: "VALUE" }),
});
```

`format([key, value])` formats both sides through their child parsers before joining them with the separator. Completion suggestions are composed when the child parsers provide suggestions: key suggestions get the separator appended, and value suggestions are prefixed with the already typed key and separator. File value suggestions retain the full `pattern` and identify the key/separator in `prefix`, so native completion can match only the value path. Regenerate installed completion scripts after upgrading to version 1.1.13.

Bash splits words at `=` by default before invoking completion, and Optique's Bash completion script rejoins those fragments, so the default separator works without extra setup. A custom separator containing other word-break characters, such as `:`, must be removed from `COMP_WORDBREAKS` so completion receives the `keyValue()` token as one word:

```bash
COMP_WORDBREAKS="${COMP_WORDBREAKS//:}"
```

Shell escaping and quote handling happen before Optique receives arguments. For example, a shell may pass `--set name="hello world"` to Optique as one token whose value is `name=hello world`; `keyValue()` then splits that token. It does not parse dotenv files, nested paths, or shell syntax.

## `integer()` parser

The `integer()` parser converts string input to numeric values with validation. It supports both regular JavaScript numbers (safe up to `Number.MAX_SAFE_INTEGER`) and arbitrary-precision `bigint` values for very large integers.

### Number mode (default)

By default, `integer()` returns JavaScript numbers and validates that input contains only digits:

```ts
import { integer } from "@optique/core/valueparser";

// Basic integer
const count = integer();

// Integer with bounds checking
const port = integer({ min: 1, max: 0xffff });

// Integer with custom metavar
const timeout = integer({ min: 0, metavar: "SECONDS" });
```

### Bigint mode

For very large integers that exceed JavaScript's safe integer range, specify `type: "bigint"`:

```ts
import { integer } from "@optique/core/valueparser";
// BigInt integer with bounds
const largeNumber = integer({
  type: "bigint",
  min: 0n,
  max: 999999999999999999999n,
});
```

### Validation and error messages

The `integer()` parser provides detailed validation:

- _Format validation_: Ensures input contains only digits with an optional leading `-`
- _Range validation_: Enforces minimum and maximum bounds
- _Safe integer protection_: Rejects values outside `Number.MIN_SAFE_INTEGER` to `Number.MAX_SAFE_INTEGER` (use `type: "bigint"` for larger values)

```bash
$ myapp --port "abc"
Error: Expected a valid integer, but got abc.

$ myapp --port "99999"
Error: Expected a value less than or equal to 65,535, but got 99999.

$ myapp --count "9007199254740993"
Error: Expected a safe integer between -9,007,199,254,740,991 and
9,007,199,254,740,991, but got 9007199254740993.
Use type: "bigint" for large values.
```

The parser uses `"INTEGER"` as its default metavar.

## `float()` parser

The `float()` parser handles floating-point numbers with comprehensive validation options. It recognizes standard decimal notation, scientific notation, and optionally special values like `NaN` and `Infinity`.

```ts
import { float } from "@optique/core/valueparser";

// Basic float
const rate = float();

// Float with bounds
const percentage = float({ min: 0.0, max: 100.0 });

// Float allowing special values
const scientific = float({
  allowNaN: true,
  allowInfinity: true,
  metavar: "NUMBER",
});
```

#### Supported formats

The `float()` parser recognizes multiple numeric formats:

- _Integers_: `42`, `-17`
- _Decimals_: `3.14`, `-2.5`, `.5`, `42.`
- _Scientific notation_: `1.23e10`, `5.67E-4`, `1e+5`
- _Special values_: `NaN`, `Infinity`, `-Infinity` (when allowed)

#### Special values

By default, `NaN` and `Infinity` are not allowed, which prevents accidental acceptance of these values. Enable them explicitly when they're meaningful for your use case:

```ts
import { float } from "@optique/core/valueparser";
// Mathematics application that handles infinite limits
const limit = float({
  allowInfinity: true,
  metavar: "LIMIT",
});

// Statistical application that handles missing data
const value = float({
  allowNaN: true,
  allowInfinity: true,
  metavar: "VALUE",
});
```

The parser uses `"NUMBER"` as its default metavar and provides clear error messages for invalid formats and out-of-range values.

## `fileSize()` parser

_This API is available since Optique 1.1.0._

The `fileSize()` parser converts human-readable data size strings into a `number` representing the equivalent byte count. It is useful for CLI tools that accept storage limits, upload caps, log rotation thresholds, or similar size values.

```ts
import { fileSize } from "@optique/core/valueparser";

// Parses "10MB", "1.5GiB", "512B", etc. → number (bytes)
const maxUpload = fileSize();

// Custom metavar shown in help text
const cacheSize = fileSize({ metavar: "SIZE" });
```

### Supported units

The parser accepts both SI (decimal) and IEC (binary) unit suffixes, matched case-insensitively:

| Unit | Bytes (SI/default)     | Unit | Bytes (IEC)           |
| ---- | ---------------------- | ---- | --------------------- |
| B    | 1                      |      |                       |
| KB   | 1 000                  | KiB  | 1 024                 |
| MB   | 1 000 000              | MiB  | 1 048 576             |
| GB   | 1 000 000 000          | GiB  | 1 073 741 824         |
| TB   | 1 000 000 000 000      | TiB  | 1 099 511 627 776     |
| PB   | 10^15                  | PiB  | 2^50                  |
| EB   | 10^18 [^filesize-safe] | EiB  | 2^60 [^filesize-safe] |

Unit suffixes are matched case-insensitively: `"1kb"`, `"1KB"`, and `"1Kb"` are all treated as 1 000 bytes. Optional whitespace between the number and unit is also accepted (`"1 MB"`).

[^filesize-safe]: In `number` mode (the default), the result must be a safe integer (≤ `Number.MAX_SAFE_INTEGER` ≈ 9 × 10^15). Values in the `EB`/`EiB` range and values above roughly 9 PB or 8 PiB are therefore rejected. Use `type: "bigint"` to lift this restriction—see the [bigint mode](#bigint-mode) section.

### Default unit

When a bare number is provided without a unit, `fileSize()` rejects it by default. Use the `defaultUnit` option to assume a unit in that case:

```ts
import { fileSize } from "@optique/core/valueparser";
// "100" → 100 000 000 bytes; "100MB" → still 100 000 000 bytes
const parser = fileSize({ defaultUnit: "MB" });
```

### Allowing negative values

By default, negative values are rejected. Pass `allowNegative: true` to accept them:

```ts
import { fileSize } from "@optique/core/valueparser";
const delta = fileSize({ allowNegative: true });
```

### SI-as-binary mode

Some tools use `KB`, `MB`, `GB` etc. to mean powers of 1 024 rather than 1 000—a widespread but technically incorrect convention. Enable `siAsBinary: true` to match that behaviour:

```ts
import { fileSize } from "@optique/core/valueparser";
// "1KB" → 1 024 bytes instead of 1 000
const legacySize = fileSize({ siAsBinary: true });
```

IEC suffixes (`KiB`, `MiB`, …) are unaffected by this option and always use powers of 1 024.

### Bigint mode

By default, `fileSize()` returns `number`, which cannot represent byte counts above roughly 9 PB exactly. Pass `type: "bigint"` to get a `bigint` result instead—this lifts the safe-integer restriction and makes `EB`/`EiB` values usable:

```ts
import { fileSize } from "@optique/core/valueparser";
const diskLimit = fileSize({ type: "bigint" });
// "1EB" → 1_000_000_000_000_000_000n
// "1EiB" → 1_152_921_504_606_846_976n
```

All options (`allowNegative`, `defaultUnit`, `siAsBinary`, `metavar`) work the same way in bigint mode.

### Error messages

```bash
$ myapp --max-upload "abc"
Error: Expected a file size like 10MB or 1.5GiB, but got abc.

$ myapp --max-upload "100"
Error: Expected a file size like 10MB or 1.5GiB, but got 100.

$ myapp --max-upload "-1MB"
Error: Expected a non-negative file size, but got -1MB.
```

The parser uses `"SIZE"` as its default metavar.

## `color()` parser

_This API is available since Optique 1.1.0._

The `color()` parser converts CSS color strings into a structured `Color` object with normalized `r`, `g`, `b`, and `a` fields. It is useful for CLI tools that accept theme colors, background colors, or any other color configuration from users.

```ts
import { color } from "@optique/core/valueparser";

// Accepts any CSS color notation
const background = color();

// Custom metavar shown in help text
const fg = color({ metavar: "FG_COLOR" });
```

### Supported formats

The parser accepts four CSS color notations by default:

| Format  | Examples                                       |
| ------- | ---------------------------------------------- |
| `hex`   | `#f00`, `#ff0000`, `#f00f`, `#ff0000ff`        |
| `rgb`   | `rgb(255, 0, 0)`, `rgba(255, 0, 0, 0.5)`       |
| `hsl`   | `hsl(0, 100%, 50%)`, `hsla(0, 100%, 50%, 0.5)` |
| `named` | `red`, `rebeccapurple`, `transparent`, …       |

Hex digits are matched case-insensitively. The `rgb` and `hsl` function names are also case-insensitive. Named colors are matched case-insensitively as well.

### Return type

The returned `Color` object has four fields:

- `r`, `g`, `b` — red, green, and blue channels as integers in the range 0–255
- `a` — alpha channel as a float in the range 0–1, where 1 is fully opaque and 0 is fully transparent

```ts
import { color, type Color } from "@optique/core/valueparser";
const result = color().parse("#ff8000");
if (result.success) {
  const c: Color = result.value;
  // c.r === 255, c.g === 128, c.b === 0, c.a === 1
}
```

### Restricting accepted formats

Use the `formats` option to limit which notations are accepted:

```ts
import { color } from "@optique/core/valueparser";
// Only hex notation
const hexOnly = color({ formats: ["hex"] });

// Hex and named colors
const hexOrNamed = color({ formats: ["hex", "named"] });
```

### Named colors

The parser recognizes all 148 CSS Level 4 named colors, including `transparent` (which has alpha 0) and `rebeccapurple`. Named color lookup is case-insensitive, so `"Red"`, `"RED"`, and `"red"` all parse to the same value.

When shell completion is active, named colors are suggested based on the current prefix.

### `format()` output

The `format()` method always outputs canonical lowercase hex: `#rrggbb` when alpha is 1, or `#rrggbbaa` when alpha is less than 1. This means `format()` output can always be re-parsed with `formats: ["hex"]`.

### Error messages

```bash
$ myapp --bg "notacolor"
Error: Expected a CSS color like #ff0000, rgb(255, 0, 0), or red, but got notacolor.
```

The parser uses `"COLOR"` as its default metavar.

## `choice()` parser

The `choice()` parser creates type-safe enumerations by restricting input to one of several predefined string values. This is perfect for options like log levels, output formats, or operation modes where only specific values make sense.

```ts
import { choice } from "@optique/core/valueparser";

// Log level choice
const logLevel = choice(["debug", "info", "warn", "error"]);

// Output format choice
const format = choice(["json", "yaml", "xml", "csv"]);

// Case-insensitive choice
const protocol = choice(["http", "https", "ftp"], {
  caseInsensitive: true,
});
```

### Type-safe string literals

The `choice()` parser creates exact string literal types rather than generic `string` types, providing excellent TypeScript integration:

```ts
import { choice } from "@optique/core/valueparser";
const level = choice(["debug", "info", "warn", "error"]);
```

### Case sensitivity

By default, matching is case-sensitive. Set `caseInsensitive: true` to accept variations:

```ts
import { choice } from "@optique/core/valueparser";
const format = choice(["JSON", "XML"], {
  caseInsensitive: true,
  metavar: "FORMAT",
});

// Accepts: "json", "JSON", "Json", "xml", "XML", "Xml"
```

### Custom matching keys

_This option is available since Optique 1.4.0._

Use `key` when both the input and declared choices need the same matching rule. The parser returns the declared spelling, which also appears in help and completion:

```ts
import { choice } from "@optique/core/valueparser";

const mode = choice(["dry-run", "force"], {
  key: (text) => text.toLowerCase().replace(/_/g, "-"),
});

mode.parse("DRY_RUN"); // { success: true, value: "dry-run" }
mode.suggest?.("dry_"); // Suggests "dry-run"
```

The function must return a string and should be pure: keys for declared choices are computed when the parser is created. Distinct choices with the same key are rejected, while repeated identical choices are deduplicated. `key` cannot be combined with `caseInsensitive`; include case folding in the function instead. Number choices do not support `key`.

Completion compares `key(choice).startsWith(key(prefix))`. Some key functions do not preserve prefixes, so their completion results may be unhelpful. An invalid choice still reports the original input and declared choices. If `key` throws or returns a non-string for an input or completion prefix, parsing reports an invalid choice and completion returns no suggestions.

### Error messages

When invalid choices are provided, the parser lists all valid options:

```bash
$ myapp --format "txt"
Error: Expected one of json, yaml, xml, csv, but got txt.
```

The parser uses `"TYPE"` as its default metavar.

### Number choices

_This feature is available since Optique 0.9.0._

The `choice()` parser also supports number literals, which is useful for options like bit depths, port numbers, or other numeric values where only specific values are valid:

```ts
import { choice } from "@optique/core/valueparser";

// Bit depth choice
const bitDepth = choice([8, 10, 12]);

// Port selection
const port = choice([80, 443, 8080]);
```

Number choices provide the same type-safe literal types as string choices:

```ts
import { choice } from "@optique/core/valueparser";
const depth = choice([8, 10, 12]);
```

> [!NOTE] The `caseInsensitive` option is only available for string choices. TypeScript will report an error if you try to use it with number choices.

### “Did you mean?” hints

_This feature is available since Optique 1.2.0._

By default, an invalid choice produces a plain error:

```bash
$ myapp --mode devo
Error: Expected one of dev and prod, but got devo.
```

Add `suggest: "nearest"` to append a hint when the input is close to a valid choice:

```ts
import { choice } from "@optique/core/valueparser";
const mode = choice(["dev", "prod"], { suggest: "nearest" });
```

With this option, the same error becomes:

```bash
$ myapp --mode devo
Error: Expected one of dev and prod, but got devo.

Did you mean "dev"?
```

The `suggest` option accepts:

`"nearest"` : Use Levenshtein distance with default thresholds to find the closest valid choice.

`{ maxDistance?, maxSuggestions? }` : Same as `"nearest"` with custom limits. `maxDistance` caps how far apart two strings can be (default 3); `maxSuggestions` caps the number of hints shown (default 3).

`"never"` _(default)_ : Disable suggestions; preserve the plain error message.

`(input, choices) => readonly string[] | undefined` : Custom suggestion logic. Return `undefined` or an empty array to suppress the hint, or a list of strings to show as suggestions.

> [!TIP] You can display valid choices in help text by enabling the `showChoices` option in your runner configuration. See the [choice display](#choice-display) section in the runners guide for details.

## `biject()` parser

_This parser is available since Optique 1.2.0._

The `biject()` parser accepts one of an object's string keys and returns the corresponding value. It is useful when the CLI spelling is a stable public token, but the application wants to work with another value such as a numeric code, a symbol, or a domain object.

```ts
import { biject } from "@optique/core/valueparser";

const status = biject({
  ok: 0,
  warning: 1,
  error: 2,
});

const result = status.parse("warning");
if (result.success) {
  result.value;
  // result.value is inferred as 0 | 1 | 2.
}
```

The mapping must be one-to-one: keys are unique by JavaScript object rules, and values must also be unique according to the same equality semantics used by `Map` and `Set`. Arrays are rejected; use a plain object so the key set matches the CLI tokens. This lets `format(value)` recover the original CLI key:

```ts
import { biject } from "@optique/core/valueparser";

const status = biject({
  ok: 0,
  warning: 1,
  error: 2,
});

status.format(2);
// "error"
```

Duplicate values and empty mappings are rejected when the parser is created:

```ts
import { biject } from "@optique/core/valueparser";

biject({});
// Throws RangeError: Expected at least one biject entry.

biject({
  foo: "dup",
  bar: "dup",
});
// Throws RangeError: Duplicate biject value for key "bar".
```

The parser exposes the mapped values through `choices`, while completion suggestions remain based on the input keys. For example, `biject({ ok: 0 })` suggests `ok` to the shell but produces the value `0`.

## `normalizeInput()` combinator

_This combinator is available since Optique 1.4.0._

Use `normalizeInput()` to change a raw string before an existing value parser validates it. For example, `choice()` can ignore case but does not trim whitespace:

```ts
import { choice, normalizeInput } from "@optique/core/valueparser";

const trim = (input: string) => input.trim();
const level = normalizeInput(choice(["error", "warn", "debug"], { caseInsensitive: true }), trim);

level.parse(" DEBUG "); // { success: true, value: "debug" }
level.suggest?.(" de"); // Suggests "debug"
```

The wrapped parser still decides the result type, error message, and suggested spelling. If it reports an invalid input, that message may show the normalized string rather than the original text. `normalizeInput()` also preserves the parser's mode, so it works with synchronous and asynchronous value parsers. Its function must be synchronous and return a string. If it throws or returns another type, parsing fails with a normalization error and completion returns no suggestions.

The same function runs on completion prefixes, but suggestions are returned unchanged. Use a pure, idempotent function that leaves suggested spellings valid. Shells may still filter suggestions against the original prefix, so even a direct `suggest()` result may not appear in a shell for a changed prefix. Nested `normalizeInput()` wrappers run their functions from the outside in.

Environment variables use the separate value parser supplied to `bindEnv()`. Pass the same wrapped parser to the CLI option and the environment binding when both should accept padded input:

```ts
import { choice, normalizeInput } from "@optique/core/valueparser";
import { option } from "@optique/core/primitives";
import { bindEnv, createEnvContext } from "@optique/env";

const levelValue = normalizeInput(choice(["debug", "info"]), (input) => input.trim());
const levelOption = bindEnv(option("--level", levelValue), {
  context: createEnvContext({ source: () => undefined }),
  key: "LEVEL",
  parser: levelValue,
});
```

`normalizeInput()` only promises to change strings passed to the wrapped parser's `parse()` or `suggest()`. Typed defaults and configuration values follow the parser's existing `validate()`/`normalize()` hooks or a `format()`/`parse()` round trip, so this function is not a general cleanup step for them. Normalize configuration text in its schema or source when needed. `ValueParser.normalize()` is a separate hook for already parsed values.

## `withSuggestions()` combinator

_This combinator is available since Optique 1.4.0._

Use `withSuggestions()` when an existing value parser already describes what the CLI accepts, but shell completion should offer candidates from somewhere else, such as a remote service or a local cache. The wrapped parser keeps deciding what is valid and what value it produces; only completion changes.

```ts
declare function listIssueNumbers(prefix: string): Promise<string[]>;
import { integer, withSuggestions } from "@optique/core/valueparser";

const issue = withSuggestions(integer({ min: 1 }), {
  mode: "async",
  async suggest(prefix) {
    return await listIssueNumbers(prefix);
  },
});

const result = await issue.parse("42");
```

Parsing `"42"` still gives the number `42`, and `"0"` or `"abc"` still fail with the messages `integer()` would give. Parsing never calls the provider; it runs only while the shell asks for completions. Candidates need not cover every accepted value, so this is different from `choice()`, which rejects anything outside its list.

The provider receives the current prefix, so it can ask the service for matching entries only. It can yield or return strings, which become literal suggestions, or full `Suggestion` objects when you want descriptions or native file completion:

```ts
import { message } from "@optique/core/message";
import { string, withSuggestions } from "@optique/core/valueparser";

const branch = withSuggestions(string({ metavar: "BRANCH" }), {
  *suggest() {
    yield "main";
    yield { kind: "literal", text: "develop", description: message`Daily work` };
  },
});
```

### Modes

A provider is synchronous by default, and the result keeps the wrapped parser's mode. With `mode: "async"`, the provider may be an async generator or return an iterable, an async iterable, or a promise of either. An async provider makes the result an async value parser even when the wrapped parser is synchronous, so its `parse()` returns a promise and the parsers containing it must be run asynchronously.

### Existing suggestions and prefix filtering

By default, the provider's candidates replace the wrapped parser's own suggestions. Set `includeExisting: true` to keep them; they come first, and a provider literal with the same text is skipped.

Literal candidates that do not start with the prefix are dropped, so a provider may return an unfiltered list. If the provider matches differently, for example case-insensitively, set `filterByPrefix: false` to keep its candidates as they are. Shells may still filter them against what the user typed. Suggestions kept by `includeExisting` are never filtered by `withSuggestions()`, so they keep the wrapped parser's own matching rules.

### Failures

Completion is best-effort. If the provider throws, rejects, or fails partway through, the candidates it produced before the failure are kept and the rest are skipped, without an error reaching the shell. `withSuggestions()` does not log these failures, so log inside the provider if you need to diagnose them. Candidates that are not strings or well-formed `Suggestion` objects are skipped.

### Dependencies

`withSuggestions()` cannot wrap a dependency source directly. Attach the suggestions first and pass the result to `dependency()`:

```ts
import { dependency } from "@optique/core/dependency";
import { choice, withSuggestions } from "@optique/core/valueparser";

const env = dependency(
  withSuggestions(choice(["dev", "staging", "prod"]), {
    suggest: () => ["dev", "prod"],
  }),
);
```

Derived value parsers from `derive()` or `deriveFrom()` can be wrapped, and keep parsing against the actual dependency values. The provider only receives the prefix, not dependency values. With `includeExisting: true`, the derived parser's dependency-aware suggestions come first. When the candidates themselves depend on another option, wrap the parser returned by the factory instead. An async provider needs an async factory:

```ts
declare function listRegions(env: string): Promise<string[]>;
import { dependency } from "@optique/core/dependency";
import { choice, string, withSuggestions } from "@optique/core/valueparser";

const env = dependency(choice(["dev", "prod"]));
const region = env.derive({
  metavar: "REGION",
  mode: "async",
  factory: (value) =>
    withSuggestions(string(), {
      mode: "async",
      suggest: () => listRegions(value),
    }),
  defaultValue: () => "dev" as const,
});
```

## `transform()` combinator

_This combinator is available since Optique 1.2.0._

The `transform()` combinator wraps an existing value parser and maps its successful result to another type. Use it when the accepted command-line spelling is already described by a parser such as `choice()` or `integer()`, but your application wants a domain-specific value.

```ts
import { choice, transform } from "@optique/core/valueparser";

type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";

const level = transform(choice(["debug", "info", "warn", "error"] as const), {
  map(value): LogLevel {
    return value.toUpperCase() as LogLevel;
  },
  unmap(value) {
    return value.toLowerCase() as "debug" | "info" | "warn" | "error";
  },
});

const result = level.parse("debug");
if (result.success) {
  result.value;
  // result.value is inferred as LogLevel.
}
```

Unlike parser-level `map()`, `transform()` needs both directions:

`map(value)` : Converts the wrapped parser's result into the public value type.

`unmap(value)` : Converts the public value back to the wrapped parser's type. This is used by `format()`, fallback validation, default handling, and help text that needs to display a value as command-line input.

The two functions should be inverses for the values your CLI accepts. For example, `unmap(map(value))` should still satisfy the wrapped parser, and `map(unmap(value))` should preserve valid transformed values. A lossy mapping can still parse CLI input, but formatting and default validation may not behave the way users expect.

The wrapped parser's mode is preserved. If you transform an async value parser, the returned parser is async too, but the mapping functions themselves must be synchronous.

### Metadata

`transform()` preserves the wrapped parser's metavar and suggestions because those describe the accepted input string. When the wrapped parser exposes `choices`, the transformed parser exposes those choices after applying `map()`:

```ts
import { choice, transform } from "@optique/core/valueparser";
const mode = transform(choice(["dev", "prod"] as const), {
  map(value) {
    return { name: value };
  },
  unmap(value: { readonly name: "dev" | "prod" }) {
    return value.name;
  },
});

const choices = mode.choices;

// choices is inferred from the transformed value type.
```

## `firstOf()` combinator

_This combinator is available since Optique 1.1.0._

Some options accept values of multiple incompatible types: a `--count` that takes either a number or the literal `auto`, an `--output` that is either a file path or `-` for standard output, a `--log-level` that accepts both named levels and numeric verbosity. The `firstOf()` combinator composes existing value parsers into such a union. It tries each constituent parser in declaration order and returns the result of the first one that succeeds:

```ts
import { choice, firstOf, integer } from "@optique/core/valueparser";

const count = firstOf(choice(["auto"]), integer({ min: 1 }));
```

The result type is inferred as the union of the constituent types, so the example above produces `"auto" | number` without manual type annotations or hand-written parsing logic. Each constituent keeps its own validation and error messages, which is the main advantage over parsing with `string()` and converting the result in a `map()`.

### Declaration order

The first constituent that accepts the input wins. When inputs overlap (for example, `choice(["1"])` and `integer()` both accept the input `1`), the earlier constituent claims them, so put more specific parsers first:

```ts
import { choice, firstOf, string } from "@optique/core/valueparser";
// Correct: the specific alias list comes before the catch-all string()
const target = firstOf(choice(["production", "staging"]), string());

// Wrong: string() accepts everything, so choice() never gets a chance
const broken = firstOf(string(), choice(["production", "staging"]));
```

### Help text

The default metavar joins the constituent metavars with `|` (for the example above, `TYPE|INTEGER`), and the `metavar` option overrides it:

```ts
import { choice, firstOf, integer } from "@optique/core/valueparser";
const count = firstOf(choice(["auto"]), integer({ min: 1 }), {
  metavar: "COUNT",
});
```

Completion suggestions are merged across all constituents that provide them. When every constituent enumerates its valid values (e.g. a `firstOf()` of multiple `choice()` parsers), the merged list is also exposed for the `showChoices` display option; if any constituent is open-ended, no choice list is shown.

### Dynamic parser lists

The variadic form requires at least two statically known arguments. When the constituents are built dynamically, pass them as a single array instead:

```ts
import { choice, firstOf, integer, type ValueParser } from "@optique/core/valueparser";
const parsers: ValueParser<"sync", "auto" | number>[] = [choice(["auto"]), integer({ min: 1 })];
const count = firstOf(parsers, { metavar: "COUNT" });
```

The array must still contain at least two parsers; shorter arrays are rejected with a `TypeError` at construction time.

### Error messages

When every constituent fails, the error lists each constituent's error on its own line:

```bash
$ myapp --count abc
Error: `--count`: Expected one of the following:
- Expected one of "auto", but got "abc".
- Expected a valid integer, but got "abc".
```

The `errors.noMatch` option replaces this combined message with a static message or one computed from the input and the constituent errors:

```ts
import { message } from "@optique/core/message";
import { choice, firstOf, integer } from "@optique/core/valueparser";
const count = firstOf(choice(["auto"]), integer({ min: 1 }), {
  errors: {
    noMatch: (input) => message`Expected ${"auto"} or a positive integer, but got ${input}.`,
  },
});
```

> [!NOTE] `firstOf()` only supports synchronous value parsers. Passing an async value parser (such as the Git parsers from _@optique/git_) throws a `TypeError` at construction time. Dependency-derived value parsers (created via `deriveFrom()` or `dependency().derive()`) are rejected the same way: invoked through `firstOf()` they would parse with default dependency values instead of the ones resolved during the current parse.

## `json()` parser

_This API is available since Optique 1.1.0._

The `json()` parser accepts any well-formed JSON string and returns the corresponding JavaScript value. It is a lightweight way to accept structured data on the command line without pulling in a full schema library.

```ts
import { json } from "@optique/core/valueparser";

// Accept any JSON value
const data = json();

const result = data.parse('{"name":"Alice","age":30}');
if (result.success) {
  console.log(result.value); // { name: "Alice", age: 30 }
}
```

The return type is the exported `Json` union, which covers all JSON-serializable values:

```ts
type Json =
  | string
  | number
  | boolean
  | null
  | { readonly [property: string]: Json }
  | readonly Json[];
```

### Root type restriction

Use the `rootType` option to restrict which JSON root type is accepted. When `rootType` is set, the TypeScript return type is narrowed accordingly:

```ts
import { json, type Json } from "@optique/core/valueparser";

// Only accept JSON objects — return type is { readonly [p: string]: Json }
const objParser = json({ rootType: "object" });

// Only accept JSON arrays — return type is readonly Json[]
const arrParser = json({ rootType: "array" });

// Only accept JSON strings — return type is string
const strParser = json({ rootType: "string" });

// Only accept JSON numbers — return type is number
const numParser = json({ rootType: "number" });

// Only accept JSON booleans — return type is boolean
const boolParser = json({ rootType: "boolean" });

// Only accept JSON null — return type is null
const nullParser = json({ rootType: "null" });
```

### Error messages

The `json()` parser provides two customizable error messages.

`invalidJson` fires when the input cannot be parsed as JSON at all:

```bash
$ myapp --config '{bad json}'
Error: `JSON`: Not a valid JSON: Expected property name or '}' in JSON at position 1
```

`invalidRootType` fires when the JSON is valid but the root type does not match `rootType`:

```bash
$ myapp --count '{"a":1}'
Error: `JSON`: Expected JSON number, but got object.
```

Both messages can be overridden with a static `Message` or a callback:

```ts
import { json } from "@optique/core/valueparser";
import { text } from "@optique/core/message";

const parser = json({
  rootType: "object",
  errors: {
    invalidJson: [text("Config must be a valid JSON string.")],
    invalidRootType: (_value, expected) => [text(`Expected a JSON ${expected}.`)],
  },
});
```

The parser uses `"JSON"` as its default metavar.

> [!TIP] For schema-validated JSON with complex shapes, consider the _@optique/zod_ or _@optique/valibot_ integrations instead.

## `cron()` parser

_This API is available since Optique 1.2.0._

The `cron()` parser validates cron schedule expressions and returns a `CronExpression` object with one property per field. By default it accepts standard five-field cron expressions: minute, hour, day of month, month, and day of week.

```ts
import { cron } from "@optique/core/valueparser";

const schedule = cron();

const result = schedule.parse("*/5 9-17 * JAN MON-FRI");
if (result.success) {
  result.value;
}
```

The parser validates values, ranges, lists, and intervals in each field:

```ts
import { cron } from "@optique/core/valueparser";
const schedule = cron();
schedule.parse("0,15,30,45 9-17/2 1,15 JAN,MAR MON-FRI");
schedule.parse("60 * * * *"); // Error: minute is out of range
schedule.parse("* 23-0 * * *"); // Error: descending range
schedule.parse("*/0 * * * *"); // Error: interval must be positive
```

Month and weekday names are accepted case-insensitively. The original field text is preserved in the returned object:

```ts
import { cron } from "@optique/core/valueparser";

const result = cron().parse("0 0 * jan mon-fri");
if (result.success) {
  result.value.month; // "jan"
  result.value.dayOfWeek; // "mon-fri"
}
```

### Seconds and years

Use `seconds: true` to require a leading seconds field, and `years: true` to require a trailing year field. When both are enabled, the parser expects seven fields:

```ts
import { cron } from "@optique/core/valueparser";

const withSeconds = cron({ seconds: true });
withSeconds.parse("0 */5 9-17 * * MON-FRI");

const withYears = cron({ years: true });
withYears.parse("*/5 9-17 * * MON-FRI 2026");

const withSecondsAndYears = cron({ seconds: true, years: true });
withSecondsAndYears.parse("0 */5 9-17 * * MON-FRI 2026");
```

The `year` field accepts years from 1970 through 2099.

### Return value

The returned `CronExpression` stores each validated field expression as a string. Its `second` and `year` properties are optional in the general type, but the parser result type preserves the options passed to `cron()`: when `seconds: true` is set, `second` is required, and when `years: true` is set, `year` is required.

```ts
interface CronExpression {
  readonly second?: string;
  readonly minute: string;
  readonly hour: string;
  readonly dayOfMonth: string;
  readonly month: string;
  readonly dayOfWeek: string;
  readonly year?: string;
}
```

`format()` joins the fields back in the order configured by the parser:

```ts
import { cron } from "@optique/core/valueparser";

const parser = cron({ seconds: true, years: true });

parser.format({
  second: "0",
  minute: "*/10",
  hour: "9-17",
  dayOfMonth: "*",
  month: "*",
  dayOfWeek: "MON-FRI",
  year: "2026",
});
// "0 */10 9-17 * * MON-FRI 2026"
```

### Quartz extensions

By default, Quartz-only day-field tokens are rejected. Set `quartz: true` to allow common Quartz day-of-month and day-of-week extensions:

```ts
import { cron } from "@optique/core/valueparser";

const schedule = cron({ quartz: true });

schedule.parse("0 0 ? * MON"); // no specific day of month
schedule.parse("0 0 L * *"); // last day of month
schedule.parse("0 0 LW * *"); // last weekday of month
schedule.parse("0 0 15W * *"); // weekday nearest the 15th
schedule.parse("0 0 ? * MON#2"); // second Monday
schedule.parse("0 0 ? * 5L"); // last Friday
```

Quartz tokens remain limited to day fields. Tokens such as `?` in the minute field or `L` in the month field are still rejected. Day-of-week suffixes such as `5L` and `MON#2` accept weekday names or numeric days from `1` to `7`.

### Error messages

The `invalidCron` error can be customized with a static message or a callback:

```ts
import { text } from "@optique/core/message";
import { cron } from "@optique/core/valueparser";

const schedule = cron({
  metavar: "SCHEDULE",
  errors: {
    invalidCron: [text("Schedule must be a valid cron expression.")],
  },
});
```

The parser uses `"CRON"` as its default metavar.

## `url()` parser

The `url()` parser validates that input is a well-formed URL and optionally restricts the allowed protocols. The parsed result is a JavaScript [`URL`] object with all the benefits of the native URL API.

```ts
import { url } from "@optique/core/valueparser";

// Basic URL parser
const endpoint = url();

// URL with protocol restrictions
const apiUrl = url({
  allowedProtocols: ["https:"],
  metavar: "HTTPS_URL",
});

// URL allowing multiple protocols
const downloadUrl = url({
  allowedProtocols: ["http:", "https:", "ftp:"],
  metavar: "URL",
});
```

[`URL`]: https://developer.mozilla.org/en-US/docs/Web/API/URL

### Protocol validation

The `allowedProtocols` option restricts which URL schemes are acceptable. Protocol names must include the trailing colon:

```ts
import { url } from "@optique/core/valueparser";
// Only secure protocols
const secureUrl = url({
  allowedProtocols: ["https:", "wss:"],
});

// Web protocols only
const webUrl = url({
  allowedProtocols: ["http:", "https:"],
});
```

### URL object benefits

The parser returns native [`URL`] objects, providing immediate access to URL components:

```ts
import { parse } from "@optique/core/parser";
import { argument } from "@optique/core/primitives";
import { url } from "@optique/core/valueparser";
const apiUrl = argument(url());
const result = parse(apiUrl, ["https://api.example.com:8080/v1/users"]);
if (result.success) {
  const url = result.value;
  console.log(`Host: ${url.hostname}`); // "api.example.com"
  console.log(`Port: ${url.port}`); // "8080"
  console.log(`Path: ${url.pathname}`); // "/v1/users"
  console.log(`Protocol: ${url.protocol}`); // "https:"
}
```

### Validation errors

The parser provides specific error messages for different validation failures:

```bash
$ myapp --url "not-a-url"
Error: Invalid URL: not-a-url.

$ myapp --url "ftp://example.com"  # when only HTTPS allowed
Error: URL protocol ftp: is not allowed. Allowed protocols: https:.
```

The parser uses `"URL"` as its default metavar.

## `origin()` parser

_This API is available since Optique 1.3.0._

The `origin()` parser accepts a web origin: a scheme, a host, and an optional port. The parsed result is a JavaScript [`URL`] object whose pathname is `/` and which carries no credentials, query, or fragment, so the value is guaranteed to name an origin rather than a full URL.

```ts
import { origin } from "@optique/core/valueparser";

// Basic origin parser
const rootOrigin = origin();

// Only secure origins
const secureOrigin = origin({ allowedProtocols: ["https:"] });
```

The input is canonicalized rather than rejected, so `HTTPS://Example.COM/` and `https://example.com:443/path` both parse to `https://example.com`. A path, query, or fragment is dropped; set `extraComponents: "reject"` to fail on them instead, including an empty `?` or `#`. Credentials are always rejected, and schemes whose origin is opaque (`mailto:`, `data:`, `file:`) are rejected, as is `blob:`, whose origin belongs to the URL it wraps. `allowedProtocols` accepts only schemes that can produce an origin, so an opaque scheme such as `file:` is refused at construction.

### Trailing dots

By default the parser strips a trailing root-zone dot, so `example.com.` becomes `example.com`. This differs from the WHATWG URL origin, which keeps the dot, and can change an exact origin comparison. Use `trailingDot: "preserve"` for the WHATWG behavior, or `trailingDot: "append"` to force a fully-qualified name.

```ts
import { origin } from "@optique/core/valueparser";
// Strips the dot: "https://example.com"
const stripped = origin();

// Keeps it: "https://example.com."
const preserved = origin({ trailingDot: "preserve" });

// Adds it: "https://example.com."
const appended = origin({ trailingDot: "append" });
```

The parser uses `"ORIGIN"` as its default metavar.

## `locale()` parser

The `locale()` parser validates locale identifiers according to the Unicode Locale Identifier standard ([BCP 47]). It returns [`Intl.Locale`] objects that provide rich locale information and integrate with JavaScript's internationalization APIs.

```ts
import { locale } from "@optique/core/valueparser";

// Basic locale parser
const userLocale = locale();

// Locale with custom metavar
const displayLocale = locale({ metavar: "LANG" });
```

[BCP 47]: https://www.rfc-editor.org/info/bcp47
[`Intl.Locale`]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Locale

### Locale validation

The parser uses the native [`Intl.Locale`] constructor for validation, ensuring compliance with international standards:

```ts
// Valid locales
const validLocales = [
  "en", // Language only
  "en-US", // Language and region
  "zh-Hans-CN", // Language, script, and region
  "de-DE-u-co-phonebk", // With Unicode extension
];

// Invalid locales will be rejected
const invalidLocales = [
  "invalid-locale",
  "en_US", // Underscore instead of hyphen
  "toolong-language-tag-name",
];
```

### Locale object benefits

The parser returns [`Intl.Locale`] objects with rich locale information:

```ts
import { parse } from "@optique/core/parser";
import { argument } from "@optique/core/primitives";
import { locale } from "@optique/core/valueparser";
const userLocale = argument(locale());
const result = parse(userLocale, ["zh-Hans-CN"]);
if (result.success) {
  const locale = result.value;
  console.log(`Language: ${locale.language}`); // "zh"
  console.log(`Script: ${locale.script}`); // "Hans"
  console.log(`Region: ${locale.region}`); // "CN"
  console.log(`Base name: ${locale.baseName}`); // "zh-Hans-CN"
}
```

The parser uses `"LOCALE"` as its default metavar and provides clear error messages for invalid locale identifiers.

## `uuid()` parser

The `uuid()` parser validates [UUID] (Universally Unique Identifier) strings according to [RFC 9562] and optionally restricts to specific UUID versions. It returns a branded `Uuid` string type for additional type safety.

```ts
import { uuid } from "@optique/core/valueparser";

// Basic UUID parser (strict RFC 9562 validation by default)
const id = uuid();

// UUID with version restrictions
const uuidV4 = uuid({
  allowedVersions: [4],
  metavar: "UUID_V4",
});

// UUID allowing multiple versions
const trackingId = uuid({
  allowedVersions: [1, 4, 5],
});
```

[UUID]: https://en.wikipedia.org/wiki/Universally_unique_identifier
[RFC 9562]: https://www.rfc-editor.org/rfc/rfc9562

### UUID format validation

The parser validates the standard UUID format: `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` where each `x` is a hexadecimal digit:

```
# Valid UUID formats
550e8400-e29b-41d4-a716-446655440000  # Version 4
123e4567-e89b-12d3-a456-426614174000  # Version 1
6ba7b810-9dad-11d1-80b4-00c04fd430c8  # Version 1
6ba7b811-9dad-11d1-80b4-00c04fd430c8  # Version 1

# Invalid formats
550e8400-e29b-41d4-a716-44665544000   # Too short
550e8400-e29b-41d4-a716-446655440000x  # Extra character
550e8400e29b41d4a716446655440000       # Missing hyphens
```

### Strict RFC 9562 validation

By default, the parser enforces strict RFC 9562 compliance:

- The _version digit_ (index 14, 0-based) must be one of the currently standardized versions: 1 through 8.
- The _variant nibble_ (index 19) must have the RFC 9562 layout (`10xx` in binary), meaning hex digits `8`, `9`, `a`, or `b`.

The _nil UUID_ (`00000000-0000-0000-0000-000000000000`) and _max UUID_ (`ffffffff-ffff-ffff-ffff-ffffffffffff`) are accepted as special standard values regardless of strict mode or `allowedVersions`.

Set `strict: false` to disable version and variant validation, accepting any well-formed UUID string:

```ts
import { uuid } from "@optique/core/valueparser";
// Accept any UUID-like string without RFC 9562 checks
const lenient = uuid({ strict: false });
```

### Version validation

When `allowedVersions` is specified, the parser checks the version digit (index 14) and validates it matches one of the allowed versions. This takes precedence over the strict default version set (1-8), but variant validation still applies in strict mode:

```ts
import { uuid } from "@optique/core/valueparser";
const uuidV4Only = uuid({ allowedVersions: [4] });

// This will pass validation (version 4 UUID)
const validV4 = "550e8400-e29b-41d4-a716-446655440000";

// This will fail validation (version 1 UUID)
const invalidV1 = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
```

### UUID type safety

The parser returns a branded `Uuid` type rather than a plain string, providing additional compile-time safety:

```ts
import { parse } from "@optique/core/parser";
import { argument } from "@optique/core/primitives";
import { uuid } from "@optique/core/valueparser";
const uuidParser = argument(uuid());
type Uuid = `${string}-${string}-${string}-${string}-${string}`;

// The branded type prevents accidental usage of regular strings as UUIDs
function processUuid(id: Uuid) {
  // Implementation here
}

const result = parse(uuidParser, ["550e8400-e29b-41d4-a716-446655440000"]);
if (result.success) {
  processUuid(result.value); // ✓ Type-safe
}

// This would cause a TypeScript error:
processUuid("not-a-uuid"); // ✗ Type error
```

The parser uses `"UUID"` as its default metavar and provides specific error messages for format violations, version mismatches, and variant violations.

## `semVer()` parser

_This API is available since Optique 1.1.0._

The `semVer()` parser validates strings according to the [Semantic Versioning 2.0.0] specification. It ensures that major, minor, and patch components are non-negative integers without leading zeros, and that pre-release and build metadata identifiers contain only permitted characters.

```ts
import { semVer } from "@optique/core/valueparser";

// String mode (default): returns a SemVerString template-literal type
const version = semVer();

// Object mode: returns a structured SemVer object
const structuredVersion = semVer({ type: "object" });
```

[Semantic Versioning 2.0.0]: https://semver.org/

### String mode

By default, `semVer()` returns a `SemVerString` template-literal type that covers all four valid forms of a SemVer string:

```ts
import { semVer, type SemVerString } from "@optique/core/valueparser";

const parser = semVer();

const result = parser.parse("1.2.3-rc.1+build.42");
if (result.success) {
  const v: SemVerString = result.value; // "1.2.3-rc.1+build.42"
}
```

The output is always the canonical form with no leading `v` prefix, even when the `v` prefix was accepted as input (see [V prefix](#v-prefix) below).

### Object mode

Pass `type: "object"` to receive a structured `SemVer` value with individual components:

```ts
import { semVer, type SemVer } from "@optique/core/valueparser";

const parser = semVer({ type: "object" });

const result = parser.parse("2.0.0-alpha.1+build.42");
if (result.success) {
  const v: SemVer = result.value;
  // v.major    → 2
  // v.minor    → 0
  // v.patch    → 0
  // v.preRelease → "alpha.1"
  // v.metadata   → "build.42"
}
```

The `preRelease` and `metadata` fields are absent (not `undefined`) when the input contains no pre-release or build metadata.

> [!NOTE] Object mode stores `major`, `minor`, and `patch` as JavaScript `number` values, so it rejects inputs whose version components exceed `Number.MAX_SAFE_INTEGER` (2⁵³ − 1 = 9,007,199,254,740,991). In the unlikely event that you need to handle version numbers of that magnitude, use string mode instead.

### V prefix

By default the parser rejects a leading `v` character. Set `allowPrefix: true` to accept the common `v1.2.3` convention:

```ts
import { semVer } from "@optique/core/valueparser";

const parser = semVer({ allowPrefix: true });

const result = parser.parse("v1.2.3");
if (result.success) {
  console.log(result.value); // "1.2.3" — prefix stripped from output
}
```

The `v` prefix is stripped from the output regardless of mode; the canonical form never includes it.

### Error messages

When input is not a valid SemVer 2.0.0 string, the parser returns an error:

```bash
$ myapp --version "1.02.0"
Error: Expected a valid Semantic Versioning 2.0.0 string (e.g. 1.0.0), but got 1.02.0.
```

Custom error messages can be provided as a static message or a function:

```ts
import { semVer } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

const parser = semVer({
  errors: {
    invalidSemVer: (input) => message`${input} is not a valid version string.`,
  },
});
```

## `port()` parser

> [!TIP] See also: [`portRange()`](#portrange-parser), [`socketAddress()`](#socketaddress-parser).

The `port()` parser validates TCP/UDP port numbers with support for both `number` and `bigint` types, range validation, and well-known port restrictions. Port numbers are commonly used in network applications for server addresses, database connections, and service configurations.

```ts
import { port } from "@optique/core/valueparser";

// Basic port parser (1-65535)
const serverPort = port();

// Non-privileged ports only (1024-65535)
const userPort = port({ min: 1024, max: 65535 });

// Development ports
const devPort = port({ min: 3000, max: 9000 });

// Disallow well-known ports (1-1023)
const appPort = port({ disallowWellKnown: true });
```

### Port number validation

By default, the `port()` parser validates that the input is a valid port number between 1 and 65535 (the full range of valid TCP/UDP ports). You can customize this range using the `min` and `max` options:

```ts
import { port } from "@optique/core/valueparser";
// Web server ports (typically 80 or 443)
const webPort = port({ min: 1, max: 65535 });

// Custom application ports
const customPort = port({ min: 8000, max: 8999 });
```

### Well-known port restrictions

The `disallowWellKnown` option rejects ports 1–1023, which typically require elevated privileges (root/administrator) to bind on most systems. This is useful for applications that should run without special permissions:

```ts
import { port } from "@optique/core/valueparser";
const unprivilegedPort = port({
  disallowWellKnown: true,
  metavar: "PORT",
});
```

When a well-known port is rejected, the error message explains why:

```bash
$ myapp --port 80
Error: Port 80 is a well-known port (1-1023) and may require elevated privileges.
```

### Number and bigint modes

Like the `integer()` parser, `port()` supports both `number` (default) and `bigint` types. While all valid port numbers fit safely in JavaScript's `number` type, the `bigint` option is provided for consistency with other numeric parsers:

```ts
import { port } from "@optique/core/valueparser";
// Default: returns number
const numPort = port();

// Bigint mode: returns bigint
const bigintPort = port({ type: "bigint" });
```

### Common use cases

The `port()` parser is commonly used in network applications:

```ts
import { option } from "@optique/core/primitives";
import { port } from "@optique/core/valueparser";
// HTTP server
const httpPort = option("--port", port({ min: 1024 }));

// Database connection
const dbPort = option("--db-port", port());

// Redis connection (default port 6379)
const redisPort = option("--redis-port", port());
```

The parser uses `"PORT"` as its default metavar and provides specific error messages for invalid port numbers, range violations, and well-known port restrictions.

## `ipv4()` parser

> [!TIP] See also: [`ipv6()`](#ipv6-parser), [`ip()`](#ip-parser) (accepts both), [`cidr()`](#cidr-parser), [`hostname()`](#hostname-parser), [`socketAddress()`](#socketaddress-parser).

The `ipv4()` parser validates IPv4 addresses in dotted-decimal notation with comprehensive filtering options for different IP address types. It is commonly used for network configuration, server addresses, and IP allowlists/blocklists.

```ts
import { ipv4 } from "@optique/core/valueparser";

// Basic IPv4 parser (allows all types)
const address = ipv4();

// Public IPs only (no private/loopback)
const publicIp = ipv4({
  allowPrivate: false,
  allowLoopback: false,
});

// Server binding (allow 0.0.0.0 and private IPs)
const bindAddress = ipv4({
  allowZero: true,
  allowPrivate: true,
});
```

### IPv4 format validation

The `ipv4()` parser validates that input matches the standard IPv4 format: four decimal octets (0-255) separated by dots (e.g., “192.168.1.1”). Each octet must be in the valid range, and the parser strictly rejects:

- _Leading zeros_: “192.168.001.1” is invalid (except single “0”)
- _Whitespace_: Leading, trailing, or embedded spaces are rejected
- _Empty octets_: “192.168..1” is invalid
- _Out-of-range values_: Octets must be 0-255

```ts
import { ipv4 } from "@optique/core/valueparser";
const parser = ipv4();

// Valid IPv4 addresses
parser.parse("192.168.1.1"); // ✓
parser.parse("10.0.0.1"); // ✓
parser.parse("255.255.255.255"); // ✓
parser.parse("0.0.0.0"); // ✓

// Invalid formats
parser.parse("192.168.001.1"); // ✗ Leading zero
parser.parse("256.1.1.1"); // ✗ Octet > 255
parser.parse("192.168.1"); // ✗ Only 3 octets
parser.parse("192.168..1"); // ✗ Empty octet
```

### IP address filtering

The parser provides fine-grained control over which IP address types are accepted through boolean filter options. All filters default to `true` (permissive), allowing you to selectively restrict specific address types:

`allowPrivate` : Controls private IP ranges (RFC 1918): 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16. Set to `false` to reject these addresses.

`allowLoopback` : Controls loopback addresses (127.0.0.0/8). Set to `false` to reject addresses like 127.0.0.1.

`allowLinkLocal` : Controls link-local addresses (169.254.0.0/16). Set to `false` to reject APIPA/link-local addresses.

`allowMulticast` : Controls multicast addresses (224.0.0.0/4). Set to `false` to reject addresses in the 224-239 range.

`allowBroadcast` : Controls the broadcast address (255.255.255.255). Set to `false` to reject the all-hosts broadcast address.

`allowZero` : Controls the zero address (0.0.0.0). Set to `false` to reject the “any” or “unspecified” address.

```ts
import { option } from "@optique/core/primitives";
import { ipv4 } from "@optique/core/valueparser";
// Public-facing API endpoint (no private/loopback IPs)
const publicEndpoint = option(
  "--api-endpoint",
  ipv4({
    allowPrivate: false,
    allowLoopback: false,
    allowLinkLocal: false,
  }),
);

// Server binding address (allow 0.0.0.0 and private IPs)
const bindAddr = option(
  "--bind",
  ipv4({
    allowZero: true,
    allowPrivate: true,
  }),
);

// Client IP address (no special addresses)
const clientIp = option(
  "--client-ip",
  ipv4({
    allowZero: false,
    allowBroadcast: false,
    allowMulticast: false,
  }),
);
```

### Error messages

The parser provides specific error messages for different validation failures:

```bash
$ myapp --ip "192.168.001.1"
Error: Expected a valid IPv4 address, but got 192.168.001.1.

$ myapp --public-ip "192.168.1.1"  # when private IPs are disallowed
Error: 192.168.1.1 is a private IP address.

$ myapp --endpoint "127.0.0.1"  # when loopback is disallowed
Error: 127.0.0.1 is a loopback address.

$ myapp --bind "255.255.255.255"  # when broadcast is disallowed
Error: 255.255.255.255 is the broadcast address.
```

### Common use cases

The `ipv4()` parser is commonly used in network applications:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { ipv4, port } from "@optique/core/valueparser";
// HTTP server configuration
const serverConfig = object({
  bind: option("--bind", ipv4({ allowPrivate: true })),
  port: option("--port", port({ min: 1024 })),
});

// Firewall rule configuration
const firewallRule = object({
  source: option("--source", ipv4()),
  dest: option("--dest", ipv4()),
});

// DNS server configuration
const dnsConfig = option(
  "--nameserver",
  ipv4({
    allowLoopback: false, // Loopback doesn't make sense for DNS
    allowZero: false, // 0.0.0.0 not valid for nameserver
  }),
);
```

The parser uses `"IPV4"` as its default metavar and returns the normalized IPv4 address as a string (e.g., “192.168.1.1”).

## `hostname()` parser

> [!TIP] See also: [`domain()`](#domain-parser), [`email()`](#email-parser), [`socketAddress()`](#socketaddress-parser), [`ipv4()`](#ipv4-parser)/[`ipv6()`](#ipv6-parser).

The `hostname()` parser validates DNS hostnames according to RFC 1123. It supports flexible options for wildcard hostnames, underscores, localhost filtering, and length constraints.

```ts
import { hostname } from "@optique/core/valueparser";

// Basic hostname parser
const host = hostname();

// Allow wildcards for certificate validation
const domain = hostname({ allowWildcard: true });

// Reject localhost
const remoteHost = hostname({ allowLocalhost: false });

// Service discovery records (with underscores)
const srvRecord = hostname({ allowUnderscore: true });
```

### Hostname validation rules

The parser validates hostnames according to RFC 1123:

- Labels are separated by dots (`.`)
- Each label must be 1-63 characters long
- Labels can contain alphanumeric characters and hyphens (`-`)
- Labels cannot start or end with a hyphen
- Total hostname length must not exceed 253 characters (by default)

For example:

- Valid: `"example.com"`, `"sub.example.com"`, `"server-01.local"`
- Invalid: `"-example.com"` (starts with hyphen), `"example..com"` (empty label), `"a".repeat(64) + ".com"` (label too long)

### Wildcard hostnames

By default, wildcard hostnames (starting with `*.`) are rejected. Enable them with the `allowWildcard` option:

```ts
import { hostname } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Allow wildcards for SSL certificate domains
const certDomain = option("--domain", hostname({ allowWildcard: true }));
```

```bash
$ example --domain "*.example.com"   # Valid
$ example --domain "*.*.example.com" # Invalid: multiple wildcards not allowed
```

### Underscores in hostnames

While technically invalid per RFC 1123, underscores are commonly used in some contexts like service discovery records. Enable them with `allowUnderscore`:

```ts
import { hostname } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Allow underscores for service discovery
const service = option("--srv", hostname({ allowUnderscore: true }));
```

```bash
$ example --srv "_http._tcp.example.com"  # Valid with allowUnderscore
$ example --srv "_http._tcp.example.com"  # Invalid by default
```

### Localhost filtering

The parser accepts `"localhost"` by default. Reject it with `allowLocalhost: false`:

```ts
import { hostname } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Require remote hosts only
const remoteHost = option("--remote", hostname({ allowLocalhost: false }));
```

```bash
$ example --remote "localhost"    # Error: Hostname 'localhost' is not allowed.
$ example --remote "example.com"  # Valid
```

### Length constraints

The default maximum hostname length is 253 characters (the RFC 1123 limit). Customize it with the `maxLength` option:

```ts
import { hostname } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Limit hostname length to 50 characters
const shortHost = option("--host", hostname({ maxLength: 50 }));
```

### Custom error messages

Customize error messages for various validation failures:

```ts
import { hostname } from "@optique/core/valueparser";
import { message, text } from "@optique/core/message";
import { option } from "@optique/core";
const host = option(
  "--host",
  hostname({
    allowWildcard: false,
    allowLocalhost: false,
    errors: {
      invalidHostname: (input) => message`Not a valid hostname: ${input}`,
      wildcardNotAllowed: message`Wildcards are forbidden`,
      localhostNotAllowed: message`Remote hosts only`,
      tooLong: (hostname, max) => message`Hostname too long (max ${text(max.toString())} chars)`,
    },
  }),
);
```

### Common use cases

**Web server host configuration:**

```ts
import { hostname } from "@optique/core/valueparser";
// Allow localhost for local development
const serverHost = hostname({ allowLocalhost: true });
```

**Remote database connections:**

```ts
import { hostname } from "@optique/core/valueparser";
// Require remote hosts only
const dbHost = hostname({ allowLocalhost: false });
```

**SSL certificate domain validation:**

```ts
import { hostname } from "@optique/core/valueparser";
// Allow wildcards for certificate domains
const certDomain = hostname({ allowWildcard: true });
```

The parser uses `"HOST"` as its default metavar and returns the hostname as-is, preserving the original case.

## `email()` parser

The `email()` parser validates email addresses according to simplified RFC 5322 addr-spec format. It supports display names, multiple addresses, domain filtering, and quoted local parts for practical email validation use cases.

```ts
import { email } from "@optique/core/valueparser";

// Basic email parser
const userEmail = email();

// Multiple comma-separated addresses
const recipients = email({ allowMultiple: true });

// Allow display names
const from = email({ allowDisplayName: true });

// Restrict to specific domains
const workEmail = email({ allowedDomains: ["company.com"] });
```

### Email validation rules

The parser validates email addresses using simplified RFC 5322 rules:

- Format: `local-part@domain`
- Local part: alphanumeric characters, dots (`.`), hyphens (`-`), underscores (`_`), and plus signs (`+`)
- Domain part: valid hostname with at least one dot
- Quoted local parts (e.g., `"user name"@example.com`) allow spaces and special characters

For example:

- Valid: `"user@example.com"`, `"first.last@example.com"`, `"user+tag@mail.example.com"`
- Invalid: `"userexample.com"` (no @ sign), `"user@example"` (no dot in domain), `"user..name@example.com"` (consecutive dots)

### Display name support

By default, display names are rejected. Enable them with the `allowDisplayName` option:

```ts
import { email } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Allow "Name <email@example.com>" format
const from = option("--from", email({ allowDisplayName: true }));
```

```bash
$ example --from "John Doe <john@example.com>"  # Valid
$ example --from "john@example.com"             # Also valid
```

The parser extracts the email address and discards the display name. Both formats (`"Name <email>"` and `Name <email>`) are accepted.

### Multiple email addresses

Parse comma-separated email lists with `allowMultiple`:

```ts
import { email } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Accept multiple comma-separated emails
const to = option("--to", email({ allowMultiple: true }));
```

```bash
$ example --to "alice@example.com,bob@example.com"  # Valid
$ example --to "alice@example.com, bob@example.com" # Whitespace trimmed
```

When `allowMultiple` is `true`, the parser returns a `readonly string[]` instead of a single `string`.

### Domain filtering

Restrict accepted email addresses to specific domains with `allowedDomains`:

```ts
import { email } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Only accept company email addresses
const workEmail = option("--email", email({ allowedDomains: ["company.com", "company.org"] }));
```

```bash
$ example --email "user@company.com"  # Valid
$ example --email "user@gmail.com"    # Error: domain not allowed
```

Domain matching is case-insensitive.

### Lowercase conversion

Normalize the domain part of email addresses to lowercase with the `lowercase` option. The local part is preserved as-is, since it is technically case-sensitive per RFC 5321.

```ts
import { email } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Normalize email domain to lowercase
const normalizedEmail = option("--email", email({ lowercase: true }));
```

```bash
$ example --email "User@Example.COM"  # Returns: "User@example.com"
```

### Quoted local parts

The parser supports quoted strings in local parts for special characters:

```ts
import { email } from "@optique/core/valueparser";
const parser = email();
const result = parser.parse('"user name"@example.com');
// result.value = '"user name"@example.com'
```

Quoted strings allow spaces and special characters that are normally forbidden in local parts, such as `@` signs inside the quotes.

### Custom error messages

Customize error messages for validation failures:

```ts
import { email } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { option } from "@optique/core";
const workEmail = option(
  "--email",
  email({
    allowedDomains: ["company.com"],
    errors: {
      invalidEmail: (input) => message`Invalid email format: ${input}`,
      domainNotAllowed: (email, domains) => message`Email ${email} must use company domain`,
    },
  }),
);
```

### Common use cases

**User registration email:**

```ts
import { email } from "@optique/core/valueparser";
// Normalize email for consistent storage
const userEmail = email({ lowercase: true });
```

**Notification recipients:**

```ts
import { email } from "@optique/core/valueparser";
// Multiple recipients with display names
const recipients = email({ allowMultiple: true, allowDisplayName: true });
```

**Corporate email restriction:**

```ts
import { email } from "@optique/core/valueparser";
// Only accept company domain emails
const corporateEmail = email({
  allowedDomains: ["company.com", "company.org"],
  lowercase: true,
});
```

The parser uses `"EMAIL"` as its default metavar.

## `socketAddress()` parser

The `socketAddress()` parser validates socket addresses in “host:port” format. It supports hostnames, IPv4 addresses, and IPv6 literals, configurable separators, default ports, and comprehensive host/port validation options. The parser returns a `SocketAddressValue` object containing both the host and port components.

```ts
import { socketAddress } from "@optique/core/valueparser";

// Basic socket address (requires port)
const endpoint = socketAddress({ requirePort: true });

// With default port
const server = socketAddress({ defaultPort: 80 });

// IP addresses only
const bind = socketAddress({
  defaultPort: 8080,
  host: { type: "ip", version: "both" },
});

// Non-privileged ports only
const listen = socketAddress({
  defaultPort: 8080,
  port: { min: 1024 },
});
```

### Socket address format

The parser accepts addresses in the following format:

- With port: `host:port` (e.g., `"localhost:3000"`, `"192.168.1.1:80"`)
- With an IPv6 literal and port: `[host]:port` (e.g., `"[::1]:8080"`, `"[2001:db8::1]:443"`)
- Without port: `host` (only when `defaultPort` is set, e.g., `"example.com"`)
- Without port for IPv6: `host` or `[host]` (only when `defaultPort` is set, e.g., `"::1"` or `"[::1]"`)

When the separator is the default `":"`, IPv6 host-and-port values use bracket notation so the parser can distinguish colons inside the address from the port separator. Bare IPv6 literals such as `"::1"` and `"2001:db8::1"` are accepted only when `defaultPort` supplies the port. Unbracketed forms such as `"::1:8080"` are treated as bare IPv6 hosts, not as host-and-port pairs; use `"[::1]:8080"` when the port is explicit.

The separator between host and port can be customized using the `separator` option. Custom separators keep the ordinary split behavior; bracket notation is intended for the default `":"` separator.

### Port requirements

By default, the port is optional if `defaultPort` is specified. Control this behavior with the `requirePort` option:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Port always required
const endpoint = option("--endpoint", socketAddress({ requirePort: true }));
```

```bash
$ example --endpoint "localhost:3000"  # Valid
$ example --endpoint "localhost"       # Error: port required
```

When `requirePort` is `false` (default) and `defaultPort` is set, the port may be omitted:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Port optional, defaults to 80
const server = option("--server", socketAddress({ defaultPort: 80 }));
```

```bash
$ example --server "example.com:443"  # Uses port 443
$ example --server "example.com"      # Uses default port 80
```

### Host type filtering

The `host.type` option controls what types of hosts are accepted:

- `"hostname"`: Accept only valid hostnames
- `"ip"`: Accept only IP addresses
- `"both"`: Accept both hostnames and IP addresses (default)

For IP hosts, `host.version` controls which IP versions are accepted:

- `4`: Accept IPv4 only
- `6`: Accept IPv6 only
- `"both"`: Accept IPv4 and IPv6 (default)

For compatibility with earlier versions, configurations that use only the legacy `host.ip` field keep the previous IPv4-only behavior unless `host.version` or the new `host.ipv4`/`host.ipv6` fields are also set.

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Only accept IP addresses for binding
const bind = option(
  "--bind",
  socketAddress({
    defaultPort: 8080,
    host: { type: "ip", version: "both" },
  }),
);
```

```bash
$ example --bind "0.0.0.0:8080"     # Valid IPv4
$ example --bind "[::1]:8080"       # Valid IPv6
$ example --bind "localhost:8080"   # Error: hostname not allowed
```

### Host validation options

Pass options to the underlying hostname or IP parser using `host.hostname`, `host.ipv4`, or `host.ipv6`:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Remote hosts only (no localhost)
const remote = option(
  "--remote",
  socketAddress({
    defaultPort: 80,
    host: {
      type: "hostname",
      hostname: { allowLocalhost: false },
    },
  }),
);
```

```bash
$ example --remote "localhost:80"     # Error: localhost not allowed
$ example --remote "example.com:80"   # Valid
```

For IPv4 addresses, use `host.ipv4` to pass options like `allowPrivate`. The older `host.ip` field is still accepted as a compatibility alias for IPv4 options:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Public IPs only
const publicServer = option(
  "--server",
  socketAddress({
    defaultPort: 443,
    host: {
      type: "ip",
      version: 4,
      ipv4: { allowPrivate: false },
    },
  }),
);
```

For IPv6 addresses, use `host.ipv6`:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// IPv6 addresses only, excluding loopback
const publicV6 = option(
  "--listen-v6",
  socketAddress({
    defaultPort: 443,
    host: {
      type: "ip",
      version: 6,
      ipv6: { allowLoopback: false },
    },
  }),
);
```

### Port validation options

Pass port validation options using the `port` field:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Non-privileged ports only
const listen = option(
  "--listen",
  socketAddress({
    defaultPort: 8080,
    port: { min: 1024, max: 65535 },
  }),
);
```

```bash
$ example --listen "localhost:80"    # Error: port too low
$ example --listen "localhost:8080"  # Valid
```

Disallow well-known ports (1-1023):

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
const server = option(
  "--server",
  socketAddress({
    defaultPort: 8080,
    port: { disallowWellKnown: true },
  }),
);
```

### Custom separator

Change the separator between host and port:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { option } from "@optique/core";
// Use space as separator
const proxy = option("--proxy", socketAddress({ separator: " ", defaultPort: 8080 }));
```

```bash
$ example --proxy "localhost 3000"  # Valid
$ example --proxy "localhost:3000"  # Invalid: wrong separator
```

The parser tries splitting at the separator to find a valid host+port pair before falling back to the host-only interpretation. This ensures that `parse(format(value))` always recovers the original value. If no split produces both a valid host and a valid port because the suffix is non-numeric (e.g., the separator appears inside the hostname), the entire input is treated as a hostname with the default port. If the suffix is numeric but not a valid port (e.g., out of range), parsing reports an invalid format error instead of falling back to host-only. For example, `"toronto"` with `separator: "to"` has no valid split and is correctly treated as a hostname.

### Return value

The parser returns a `SocketAddressValue` object:

```ts
import { socketAddress } from "@optique/core/valueparser";
const parser = socketAddress({ defaultPort: 80 });
const result = parser.parse("example.com:443");

if (result.success) {
  console.log(result.value.host); // "example.com"
  console.log(result.value.port); // 443
}
```

Parsed IPv6 hosts are normalized with the same canonicalization behavior as `ipv6()`. When formatting, the default `":"` separator emits bracket notation for IPv6 hosts:

```ts
import { socketAddress } from "@optique/core/valueparser";
const parser = socketAddress();

parser.format({ host: "::1", port: 8080 }); // "[::1]:8080"
parser.format({
  host: "2001:0db8:0:0:0:0:0:1",
  port: 443,
}); // "[2001:db8::1]:443"
```

### Custom error messages

Customize error messages for validation failures:

```ts
import { socketAddress } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { option } from "@optique/core";
const endpoint = option(
  "--endpoint",
  socketAddress({
    requirePort: true,
    errors: {
      invalidFormat: (input) => message`Invalid endpoint: ${input}`,
      missingPort: message`You must specify a port number`,
    },
  }),
);
```

### Common use cases

**Web server configuration:**

```ts
import { socketAddress } from "@optique/core/valueparser";
// Allow any host, default to port 8080
const listen = socketAddress({ defaultPort: 8080 });
```

**Database connections:**

```ts
import { socketAddress } from "@optique/core/valueparser";
// Require explicit host and port
const dbServer = socketAddress({ requirePort: true });
```

**Proxy configuration:**

```ts
import { socketAddress } from "@optique/core/valueparser";
// Accept hostnames and IPs, default port 3128
const proxy = socketAddress({
  defaultPort: 3128,
  host: { type: "both" },
});
```

**Service binding (IP addresses only):**

```ts
import { socketAddress } from "@optique/core/valueparser";
// Bind to IP addresses only, non-privileged ports
const bind = socketAddress({
  defaultPort: 8080,
  host: { type: "ip", version: "both" },
  port: { min: 1024 },
});
```

The parser uses `"HOST:PORT"` as its default metavar.

## `portRange()` parser

The `portRange()` parser validates port ranges in the format `start-end` (e.g., `8000-8080`). It supports both number and bigint types, custom separators, and comprehensive validation options including min/max constraints and well-known port filtering.

```ts
import { portRange } from "@optique/core/valueparser";

// Basic port range (number type)
const range = portRange();

// Custom separator
const colonRange = portRange({ separator: ":" });

// Allow single ports (returns {start: 8080, end: 8080})
const flexibleRange = portRange({ allowSingle: true });

// Restrict to non-privileged ports
const unprivilegedRange = portRange({ min: 1024 });

// BigInt type for consistency with other APIs
const bigintRange = portRange({ type: "bigint" });
```

### Port range format

The parser accepts port ranges in `start-end` format where both start and end must be valid port numbers (1-65535):

```ts
import { portRange } from "@optique/core/valueparser";
const parser = portRange();
parser.parse("8000-8080"); // { start: 8000, end: 8080 }
parser.parse("80-443"); // { start: 80, end: 443 }
parser.parse("1-65535"); // { start: 1, end: 65535 }
```

The start port must be less than or equal to the end port:

```ts
import { portRange } from "@optique/core/valueparser";
const parser = portRange();
parser.parse("8080-8000"); // Error: start port must not be greater than end port
```

### Single port mode

When `allowSingle` is enabled, the parser accepts single port numbers and returns a range where start equals end:

```ts
import { portRange } from "@optique/core/valueparser";

const parser = portRange({ allowSingle: true });
parser.parse("8080"); // { start: 8080, end: 8080 }
parser.parse("80-443"); // { start: 80, end: 443 }
```

Without `allowSingle`, single ports are rejected:

```ts
import { portRange } from "@optique/core/valueparser";

const parser = portRange();
parser.parse("8080"); // Error: must be in the format PORT-PORT
```

### Custom separator

The default separator is `"-"`, but you can specify any string:

```ts
import { portRange } from "@optique/core/valueparser";

// Colon separator
const colonRange = portRange({ separator: ":" });
colonRange.parse("8000:8080"); // { start: 8000, end: 8080 }

// Multi-character separator
const toRange = portRange({ separator: " to " });
toRange.parse("8000 to 8080"); // { start: 8000, end: 8080 }
```

The separator is also used in the metavar and error messages:

```ts
import { portRange } from "@optique/core/valueparser";

portRange({ separator: ":" }).metavar; // "PORT:PORT"
portRange({ separator: " to " }).metavar; // "PORT to PORT"
```

### Min/max constraints

Restrict the allowed port range using `min` and `max` options. These constraints apply to both the start and end ports:

```ts
import { portRange } from "@optique/core/valueparser";

// Only non-privileged ports
const unprivileged = portRange({ min: 1024 });
unprivileged.parse("1024-8080"); // { start: 1024, end: 8080 }
unprivileged.parse("80-443"); // Error: must be at least 1024

// Limit to ephemeral port range
const ephemeral = portRange({ min: 49152, max: 65535 });
ephemeral.parse("50000-51000"); // { start: 50000, end: 51000 }
ephemeral.parse("8000-8080"); // Error: must be at least 49152
```

### Well-known port filtering

The `disallowWellKnown` option rejects well-known ports (1-1023) in both the start and end positions:

```ts
import { portRange } from "@optique/core/valueparser";

const parser = portRange({ disallowWellKnown: true });
parser.parse("1024-8080"); // { start: 1024, end: 8080 }
parser.parse("80-443"); // Error: must not be a well-known port (1-1023)
parser.parse("1024-1023"); // Error: must not be a well-known port (1-1023)
```

### Number vs bigint types

The parser supports both `number` (default) and `bigint` types:

```ts
import { portRange } from "@optique/core/valueparser";

// Number type (default)
const numRange = portRange();
numRange.parse("8000-8080"); // { start: 8000, end: 8080 }

// BigInt type
const bigintRange = portRange({ type: "bigint" });
bigintRange.parse("8000-8080"); // { start: 8000n, end: 8080n }
```

The bigint type is useful for consistency when working with APIs that use bigint for port numbers.

### Return value

The parser returns a `PortRangeValue` object with `start` and `end` properties:

```ts
import { portRange } from "@optique/core/valueparser";

interface PortRangeValueNumber {
  readonly start: number;
  readonly end: number;
}

interface PortRangeValueBigInt {
  readonly start: bigint;
  readonly end: bigint;
}
```

The type is inferred based on the `type` option:

```ts
import { portRange } from "@optique/core/valueparser";

const numRange = portRange();
const result1 = numRange.parse("8000-8080");
if (result1.success) {
  result1.value.start; // type: number
}

const bigintRange = portRange({ type: "bigint" });
const result2 = bigintRange.parse("8000-8080");
if (result2.success) {
  result2.value.start; // type: bigint
}
```

### Custom error messages

All error messages can be customized via the `errors` option:

```ts
import { portRange } from "@optique/core/valueparser";
import { message, text } from "@optique/core/message";
import { option } from "@optique/core";
const portOpt = option(
  "--ports",
  portRange({
    errors: {
      invalidFormat: message`Port range must be START-END`,
      invalidRange: message`START must be ≤ END`,
      invalidPort: message`Ports must be 1-65535`,
      belowMinimum: (port, min) =>
        message`Port ${text(port.toString())} is below minimum ${text(min.toString())}`,
      aboveMaximum: (port, max) =>
        message`Port ${text(port.toString())} is above maximum ${text(max.toString())}`,
      wellKnownNotAllowed: message`System ports (1-1023) are not allowed`,
    },
  }),
);
```

The `invalidFormat` and `invalidRange` errors are specific to port ranges, while other errors (`invalidPort`, `belowMinimum`, `aboveMaximum`, `wellKnownNotAllowed`) are inherited from the underlying `port()` parser.

### Common use cases

**Dynamic server port pools:**

```ts
import { portRange } from "@optique/core/valueparser";
// Accept ranges or single ports for service binding
const ports = portRange({
  allowSingle: true,
  min: 1024,
  metavar: "PORTS",
});
```

**Load balancer configuration:**

```ts
import { portRange } from "@optique/core/valueparser";
// Backend server port range
const backendPorts = portRange({
  min: 8000,
  max: 9000,
});
```

**Firewall rules:**

```ts
import { portRange } from "@optique/core/valueparser";
// Allow specifying port ranges for firewall configuration
const allowedPorts = portRange({
  allowSingle: true,
  disallowWellKnown: true,
});
```

**Container port mapping:**

```ts
import { portRange } from "@optique/core/valueparser";
// Map container port ranges (colon separator for Docker-style syntax)
const portMapping = portRange({
  separator: ":",
  min: 1024,
});
```

The parser uses `"PORT-PORT"` as its default metavar (or `"PORT{separator}PORT"` when a custom separator is specified).

## `macAddress()` parser

The `macAddress()` parser validates MAC (Media Access Control) addresses, commonly used to identify network interface hardware. It accepts MAC-48 addresses (6 octets, 12 hexadecimal digits) in multiple common formats with support for case conversion and output normalization.

### Supported formats

The parser accepts MAC addresses in four standard formats:

```ts
import { macAddress } from "@optique/core/valueparser";

const parser = macAddress();
const result1 = parser.parse("00:1A:2B:3C:4D:5E"); // Colon-separated
const result2 = parser.parse("00-1A-2B-3C-4D-5E"); // Hyphen-separated
const result3 = parser.parse("001A.2B3C.4D5E"); // Cisco format (dot-separated)
const result4 = parser.parse("001A2B3C4D5E"); // No separator
```

Colon-separated and hyphen-separated formats also accept single-digit octets (1 hex digit), which are automatically zero-padded to canonical two-digit form:

```ts
import { macAddress } from "@optique/core/valueparser";

const parser = macAddress();
const result = parser.parse("0:1:2:3:4:5");
if (result.success) {
  result.value; // "00:01:02:03:04:05"
}
```

> [!NOTE] Dot-separated (Cisco) and no-separator formats require exactly the original fixed widths (4 hex digits per group and 12 hex digits total, respectively) and do not accept short-form input.

By default, the parser accepts any of these formats. You can restrict it to a specific format using the `separator` option:

```ts
import { macAddress } from "@optique/core/valueparser";
// Accept only colon-separated format
const colonOnly = macAddress({ separator: ":" });

const result = colonOnly.parse("00:1A:2B:3C:4D:5E");
if (result.success) {
  result.value; // "00:1A:2B:3C:4D:5E"
}

// Rejects other formats
const invalid = colonOnly.parse("00-1A-2B-3C-4D-5E");
if (!invalid.success) {
  invalid.error; // "Invalid MAC address."
}
```

The `separator` option accepts:

- `":"` - Colon-separated format (e.g., `00:1A:2B:3C:4D:5E`)
- `"-"` - Hyphen-separated format (e.g., `00-1A-2B-3C-4D-5E`)
- `"."` - Cisco dot notation (e.g., `001A.2B3C.4D5E`)
- `"none"` - No separator (e.g., `001A2B3C4D5E`)
- `"any"` - Accept any format (default)

### Case conversion

The parser provides case conversion options for hexadecimal digits:

```ts
import { macAddress } from "@optique/core/valueparser";
// Preserve original case (default)
const preserveCase = macAddress({ case: "preserve" });
const result1 = preserveCase.parse("00:1a:2B:3c:4D:5e");
if (result1.success) {
  result1.value; // "00:1a:2B:3c:4D:5e"
}

// Convert to uppercase
const upperCase = macAddress({ case: "upper" });
const result2 = upperCase.parse("00:1a:2b:3c:4d:5e");
if (result2.success) {
  result2.value; // "00:1A:2B:3C:4D:5E"
}

// Convert to lowercase
const lowerCase = macAddress({ case: "lower" });
const result3 = lowerCase.parse("00:1A:2B:3C:4D:5E");
if (result3.success) {
  result3.value; // "00:1a:2b:3c:4d:5e"
}
```

### Output normalization

The `outputSeparator` option normalizes the output format regardless of the input format:

```ts
import { macAddress } from "@optique/core/valueparser";
// Normalize all inputs to colon-separated
const normalize = macAddress({
  outputSeparator: ":",
  case: "upper",
});

const result1 = normalize.parse("00-1a-2b-3c-4d-5e");
if (result1.success) {
  result1.value; // "00:1A:2B:3C:4D:5E"
}

const result2 = normalize.parse("001a.2b3c.4d5e");
if (result2.success) {
  result2.value; // "00:1A:2B:3C:4D:5E"
}
```

Single-digit octets are also zero-padded during output normalization, ensuring canonical MAC-48 strings and correct round-tripping:

```ts
import { macAddress } from "@optique/core/valueparser";
const dotNormalize = macAddress({ outputSeparator: ".", case: "upper" });
const result3 = dotNormalize.parse("0:1:2:3:4:5");
if (result3.success) {
  result3.value; // "0001.0203.0405"
}
```

The `outputSeparator` option accepts the same values as `separator` except `"any"`. When not specified, the output preserves the input format.

### Return value

The parser returns a formatted string according to the `case` and `outputSeparator` options:

```ts
import { macAddress } from "@optique/core/valueparser";
const parser = macAddress({
  outputSeparator: ":",
  case: "upper",
});

const result = parser.parse("00-1a-2b-3c-4d-5e");
if (result.success) {
  const mac: string = result.value; // "00:1A:2B:3C:4D:5E"
}
```

### Custom error messages

You can customize error messages using the `errors` option:

```ts
import { macAddress } from "@optique/core/valueparser";
import { message, text } from "@optique/core/message";
const parser = macAddress({
  errors: {
    invalidMacAddress: (input) =>
      message`Invalid MAC address: ${text(input)}. Expected format: XX:XX:XX:XX:XX:XX`,
  },
});

const result = parser.parse("not-a-mac");
if (!result.success) {
  result.error; // "Invalid MAC address: not-a-mac. Expected format: XX:XX:XX:XX:XX:XX"
}
```

### Common use cases

**Network device configuration:**

```ts
import { macAddress } from "@optique/core/valueparser";
// Standardize MAC addresses to uppercase colon format
const deviceMac = macAddress({
  outputSeparator: ":",
  case: "upper",
});
```

**Cisco router configuration:**

```ts
import { macAddress } from "@optique/core/valueparser";
// Accept only Cisco dot notation format
const ciscoMac = macAddress({
  separator: ".",
  case: "lower",
});
```

**Access control lists:**

```ts
import { macAddress } from "@optique/core/valueparser";
// Accept any format but normalize for storage
const aclMac = macAddress({
  outputSeparator: "none",
  case: "upper",
});
```

**Network monitoring tools:**

```ts
import { macAddress } from "@optique/core/valueparser";
// Accept any format for user convenience
const monitorMac = macAddress();
```

The parser uses `"MAC"` as its default metavar.

## `domain()` parser

The `domain()` parser validates domain names according to RFC 1035 with configurable options for subdomain filtering, TLD restrictions, minimum label requirements, and case normalization.

### Basic validation

The parser validates domain names with the following rules:

- Each label (part separated by dots) must be 1-63 characters
- Labels can contain alphanumeric characters and hyphens
- Labels cannot start or end with a hyphen
- By default, requires at least 2 labels (e.g., `example.com`)

```ts
import { domain } from "@optique/core/valueparser";

const parser = domain();
const result1 = parser.parse("example.com");
if (result1.success) {
  result1.value; // "example.com"
}

const result2 = parser.parse("www.example.com");
if (result2.success) {
  result2.value; // "www.example.com"
}

const result3 = parser.parse("api.staging.example.com");
if (result3.success) {
  result3.value; // "api.staging.example.com"
}
```

### Subdomain filtering

Use the `allowSubdomains` option to restrict to root domains only:

```ts
import { domain } from "@optique/core/valueparser";
// Accept only root domains (2 labels)
const rootOnly = domain({ allowSubdomains: false });

const result1 = rootOnly.parse("example.com");
if (result1.success) {
  result1.value; // "example.com"
}

// Rejects subdomains
const result2 = rootOnly.parse("www.example.com");
if (!result2.success) {
  result2.error; // "Subdomains are not allowed, but got www.example.com."
}
```

### TLD restrictions

Use the `allowedTlds` option to restrict accepted top-level domains:

```ts
import { domain } from "@optique/core/valueparser";
// Accept only specific TLDs
const restrictedTLD = domain({ allowedTlds: ["com", "org", "net"] });

const result1 = restrictedTLD.parse("example.com");
if (result1.success) {
  result1.value; // "example.com"
}

// Case-insensitive TLD matching
const result2 = restrictedTLD.parse("example.COM");
if (result2.success) {
  result2.value; // "example.COM"
}

// Rejects disallowed TLDs
const result3 = restrictedTLD.parse("example.io");
if (!result3.success) {
  result3.error; // "Top-level domain io is not allowed. Allowed TLDs: com, org, net."
}
```

### Minimum labels

Use the `minLabels` option to require a specific number of labels:

```ts
import { domain } from "@optique/core/valueparser";
// Require at least 3 labels
const threeLabels = domain({ minLabels: 3 });

const result1 = threeLabels.parse("www.example.com");
if (result1.success) {
  result1.value; // "www.example.com"
}

const result2 = threeLabels.parse("example.com");
if (!result2.success) {
  result2.error; // "Domain example.com must have at least 3 labels."
}

// Allow single-label domains (e.g., "localhost")
const singleLabel = domain({ minLabels: 1 });
const result3 = singleLabel.parse("localhost");
if (result3.success) {
  result3.value; // "localhost"
}
```

### Case normalization

Use the `lowercase` option to normalize domain names to lowercase:

```ts
import { domain } from "@optique/core/valueparser";
// Preserve original case (default)
const preserveCase = domain();
const result1 = preserveCase.parse("Example.COM");
if (result1.success) {
  result1.value; // "Example.COM"
}

// Convert to lowercase
const lowerCase = domain({ lowercase: true });
const result2 = lowerCase.parse("Example.COM");
if (result2.success) {
  result2.value; // "example.com"
}
```

### Return value

The parser returns a string representing the domain name, optionally normalized to lowercase:

```ts
import { domain } from "@optique/core/valueparser";
const parser = domain({ lowercase: true });
const result = parser.parse("WWW.Example.COM");
if (result.success) {
  const domainName: string = result.value; // "www.example.com"
}
```

### Custom error messages

You can customize error messages using the `errors` option:

```ts
import { domain } from "@optique/core/valueparser";
import { message, text } from "@optique/core/message";
const parser = domain({
  allowSubdomains: false,
  allowedTlds: ["com", "org"],
  errors: {
    invalidDomain: (input) => message`Invalid domain: ${text(input)}`,
    subdomainsNotAllowed: (domain) => message`Only root domains allowed, got: ${text(domain)}`,
    tldNotAllowed: (tld, allowed) => message`TLD ${text(tld)} not in: ${text(allowed.join(", "))}`,
    tooFewLabels: (domain, min) => message`${text(domain)} needs ${text(min.toString())} labels`,
  },
});

const result = parser.parse("example..com");
if (!result.success) {
  result.error; // Custom error message
}
```

### Common use cases

**Website configuration:**

```ts
import { domain } from "@optique/core/valueparser";
// Accept any valid domain, normalize to lowercase
const websiteDomain = domain({ lowercase: true });
```

**Email domain validation:**

```ts
import { domain } from "@optique/core/valueparser";
// Restrict to specific TLDs for corporate email
const emailDomain = domain({
  allowedTlds: ["com", "org", "edu"],
  lowercase: true,
});
```

**DNS configuration:**

```ts
import { domain } from "@optique/core/valueparser";
// Root domains only for DNS zone setup
const zoneDomain = domain({
  allowSubdomains: false,
  lowercase: true,
});
```

**API endpoint configuration:**

```ts
import { domain } from "@optique/core/valueparser";
// Any valid domain with minimum 2 labels
const apiDomain = domain({
  minLabels: 2,
  lowercase: true,
});
```

The parser uses `"DOMAIN"` as its default metavar.

## `ipv6()` parser

The `ipv6()` parser validates and normalizes IPv6 addresses to canonical form (lowercase, compressed using `::` notation where appropriate). It supports full addresses, compressed notation, and IPv4-mapped IPv6 addresses, with configurable address type restrictions.

### Basic validation

The parser validates IPv6 addresses in various formats:

```ts
import { ipv6 } from "@optique/core/valueparser";

const parser = ipv6();

// Full format
const result1 = parser.parse("2001:0db8:85a3:0000:0000:8a2e:0370:7334");
if (result1.success) {
  result1.value; // "2001:db8:85a3::8a2e:370:7334" (compressed)
}

// Compressed format
const result2 = parser.parse("2001:db8::1");
if (result2.success) {
  result2.value; // "2001:db8::1"
}

// IPv4-mapped IPv6
const result3 = parser.parse("::ffff:192.0.2.1");
if (result3.success) {
  result3.value; // "::ffff:c000:201"
}

// Loopback
const result4 = parser.parse("::1");
if (result4.success) {
  result4.value; // "::1"
}
```

### Address type filtering

The parser provides options to restrict specific address types:

```ts
import { ipv6 } from "@optique/core/valueparser";
// No loopback addresses
const noLoopback = ipv6({ allowLoopback: false });
const result1 = noLoopback.parse("::1");
if (!result1.success) {
  result1.error; // "::1 is a loopback address."
}

// Global unicast only (no link-local, no unique local)
const publicOnly = ipv6({
  allowLinkLocal: false,
  allowUniqueLocal: false,
});

const result2 = publicOnly.parse("fe80::1");
if (!result2.success) {
  result2.error; // "fe80::1 is a link-local address."
}

const result3 = publicOnly.parse("fc00::1");
if (!result3.success) {
  result3.error; // "fc00::1 is a unique local address."
}
```

### Address type categories

The parser recognizes these IPv6 address types:

- **Loopback** (`::1`): Local loopback address
- **Link-local** (`fe80::/10`): Addresses for single network segment
- **Unique local** (`fc00::/7`): Private addresses for local communication
- **Multicast** (`ff00::/8`): Addresses for multicast groups
- **Zero** (`::`): All-zeros address

### Normalization

The parser automatically normalizes IPv6 addresses to canonical form:

- Converts to lowercase
- Removes leading zeros from each group
- Compresses the longest sequence of consecutive zero groups with `::`

```ts
import { ipv6 } from "@optique/core/valueparser";
const parser = ipv6();

// Uppercase converted to lowercase
const result1 = parser.parse("2001:DB8:85A3::8A2E:370:7334");
if (result1.success) {
  result1.value; // "2001:db8:85a3::8a2e:370:7334"
}

// Leading zeros removed and compressed
const result2 = parser.parse("2001:0db8:0000:0000:0000:0000:0000:0001");
if (result2.success) {
  result2.value; // "2001:db8::1"
}
```

### Return value

The parser returns a string representing the normalized IPv6 address in canonical form (lowercase, compressed).

The parser uses `"IPV6"` as its default metavar.

## `ip()` parser

The `ip()` parser accepts both IPv4 and IPv6 addresses, delegating to the `ipv4()` and `ipv6()` parsers based on the detected format. It can be configured to accept only IPv4, only IPv6, or both (default).

### Basic validation

By default, the parser accepts both IP versions:

```ts
import { ip } from "@optique/core/valueparser";

const parser = ip();

// IPv4 address
const result1 = parser.parse("192.0.2.1");
if (result1.success) {
  result1.value; // "192.0.2.1"
}

// IPv6 address
const result2 = parser.parse("2001:db8::1");
if (result2.success) {
  result2.value; // "2001:db8::1"
}
```

### Version filtering

Use the `version` option to restrict to a specific IP version:

```ts
import { ip } from "@optique/core/valueparser";
// IPv4 only
const ipv4Only = ip({ version: 4 });
const result1 = ipv4Only.parse("192.0.2.1");
if (result1.success) {
  result1.value; // "192.0.2.1"
}

const result2 = ipv4Only.parse("2001:db8::1");
if (!result2.success) {
  result2.error; // "Expected a valid IP address, but got 2001:db8::1."
}

// IPv6 only
const ipv6Only = ip({ version: 6 });
const result3 = ipv6Only.parse("2001:db8::1");
if (result3.success) {
  result3.value; // "2001:db8::1"
}
```

### Passing options to IPv4/IPv6 parsers

The parser accepts separate options for IPv4 and IPv6 validation:

```ts
import { ip } from "@optique/core/valueparser";
// Public IPs only (both versions)
const publicOnly = ip({
  ipv4: { allowPrivate: false, allowLoopback: false },
  ipv6: { allowLinkLocal: false, allowUniqueLocal: false },
});

const result1 = publicOnly.parse("192.168.1.1");
if (!result1.success) {
  result1.error; // "192.168.1.1 is a private IP address."
}

const result2 = publicOnly.parse("fe80::1");
if (!result2.success) {
  result2.error; // "fe80::1 is a link-local address."
}
```

### Shared error messages

The parser supports shared error messages that apply to both IP versions:

```ts
import { ip } from "@optique/core/valueparser";
import type { Message } from "@optique/core/message";
const parser = ip({
  errors: {
    loopbackNotAllowed: [
      { type: "text", text: "Loopback addresses are not allowed" },
    ] satisfies Message,
  },
  ipv4: { allowLoopback: false },
  ipv6: { allowLoopback: false },
});

const result1 = parser.parse("127.0.0.1");
if (!result1.success) {
  result1.error; // "Loopback addresses are not allowed"
}

const result2 = parser.parse("::1");
if (!result2.success) {
  result2.error; // "Loopback addresses are not allowed"
}
```

### Return value

The parser returns a normalized IP address string. IPv4 addresses are returned as-is, while IPv6 addresses are normalized to canonical form (lowercase, compressed).

When `version` is `"both"`, the parser tries IPv4 first, then IPv6 if IPv4 fails. This means IPv4-mapped IPv6 addresses like `::ffff:192.0.2.1` are parsed as IPv6. However, IPv4 restrictions (e.g., `allowPrivate: false`, `allowLoopback: false`) are still applied to the embedded IPv4 address in IPv4-mapped IPv6 addresses, so they cannot be used to bypass IPv4 policy.

The parser uses `"IP"` as its default metavar.

## `cidr()` parser

The `cidr()` parser validates CIDR notation (IP address with prefix length) and returns a structured object containing the normalized IP address, prefix length, and IP version.

### Basic validation

The parser validates CIDR notation for both IPv4 and IPv6:

```ts
import { cidr } from "@optique/core/valueparser";

const parser = cidr();

// IPv4 CIDR
const result1 = parser.parse("192.0.2.0/24");
if (result1.success) {
  result1.value.address; // "192.0.2.0"
  result1.value.prefix; // 24
  result1.value.version; // 4
}

// IPv6 CIDR
const result2 = parser.parse("2001:db8::/32");
if (result2.success) {
  result2.value.address; // "2001:db8::"
  result2.value.prefix; // 32
  result2.value.version; // 6
}
```

### Prefix validation

The parser validates prefix lengths based on IP version:

- IPv4: 0-32
- IPv6: 0-128

```ts
import { cidr } from "@optique/core/valueparser";
const parser = cidr();

// Valid IPv4 prefix
const result1 = parser.parse("192.0.2.0/32");
if (result1.success) {
  result1.value.prefix; // 32
}

// Invalid IPv4 prefix (>32)
const result2 = parser.parse("192.0.2.0/33");
if (!result2.success) {
  result2.error; // "Expected a prefix length between 0 and 32 for IPv4, but got 33."
}

// Valid IPv6 prefix
const result3 = parser.parse("2001:db8::/128");
if (result3.success) {
  result3.value.prefix; // 128
}
```

### Prefix constraints

Use `minPrefix` and `maxPrefix` options to constrain the prefix length:

```ts
import { cidr } from "@optique/core/valueparser";
// Subnet sizes between /16 and /24
const subnet = cidr({
  version: 4,
  minPrefix: 16,
  maxPrefix: 24,
});

const result1 = subnet.parse("192.0.2.0/20");
if (result1.success) {
  result1.value.prefix; // 20
}

const result2 = subnet.parse("192.0.2.0/8");
if (!result2.success) {
  result2.error; // "Expected a prefix length greater than or equal to 16, but got 8."
}

const result3 = subnet.parse("192.0.2.0/28");
if (!result3.success) {
  result3.error; // "Expected a prefix length less than or equal to 24, but got 28."
}
```

### Version filtering

Use the `version` option to restrict to IPv4 or IPv6 CIDR:

```ts
import { cidr } from "@optique/core/valueparser";
// IPv4 CIDR only
const ipv4Cidr = cidr({ version: 4 });
const result1 = ipv4Cidr.parse("192.0.2.0/24");
if (result1.success) {
  result1.value.version; // 4
}

const result2 = ipv4Cidr.parse("2001:db8::/32");
if (!result2.success) {
  result2.error; // "Expected a valid CIDR notation, but got 2001:db8::/32."
}
```

### IP address validation

The parser delegates IP address validation to `ipv4()` and `ipv6()` parsers, so you can pass IPv4 and IPv6 options:

```ts
import { cidr } from "@optique/core/valueparser";
// Public IP ranges only
const publicCidr = cidr({
  ipv4: { allowPrivate: false },
  ipv6: { allowLinkLocal: false, allowUniqueLocal: false },
});

const result1 = publicCidr.parse("192.168.0.0/24");
if (!result1.success) {
  result1.error; // "192.168.0.0 is a private IP address."
}
```

### Return value

The parser returns a `CidrValue` object with three fields:

- `address`: The normalized IP address (string)
- `prefix`: The prefix length (number)
- `version`: The IP version (4 or 6)

```ts
import { cidr } from "@optique/core/valueparser";
const parser = cidr();
const result = parser.parse("192.0.2.0/24");
if (result.success) {
  const { address, prefix, version } = result.value;
  console.log(`${address}/${prefix} (IPv${version})`);
  // "192.0.2.0/24 (IPv4)"
}
```

IPv6 addresses are normalized to canonical form (lowercase, compressed):

```ts
import { cidr } from "@optique/core/valueparser";
const parser = cidr();
const result = parser.parse("2001:0DB8:0000:0000:0000:0000:0000:0000/32");
if (result.success) {
  result.value.address; // "2001:db8::"
  result.value.prefix; // 32
}
```

The parser uses `"CIDR"` as its default metavar.

## `path()` parser

The `path()` parser validates file system paths with comprehensive options for existence checking, type validation, and file extension filtering. Unlike other built-in value parsers, `path()` is provided by the _@optique/run_ package since it uses Node.js file system APIs.

```ts
import { path } from "@optique/run/valueparser";

// Basic path parser (any path, no validation)
const configPath = path({ metavar: "CONFIG" });

// File must exist
const inputFile = path({ metavar: "FILE", mustExist: true, type: "file" });

// Directory must exist
const outputDir = path({ metavar: "DIR", mustExist: true, type: "directory" });

// Config files with specific extensions
const configFile = path({
  metavar: "CONFIG",
  mustExist: true,
  type: "file",
  extensions: [".json", ".yaml", ".yml"],
});
```

### Path validation options

The `path()` parser accepts comprehensive configuration options:

```ts
interface PathOptions {
  metavar?: string; // Custom metavar (default: "PATH")
  mustExist?: boolean; // Path must exist on filesystem (default: false)
  mustNotExist?: boolean; // Path must not exist (default: false)
  type?: "file" | "directory" | "either"; // Expected path type (default: "either")
  allowCreate?: boolean; // Allow creating new files (default: false)
  extensions?: string[]; // Allowed file extensions (e.g., [".json", ".txt"])
}
```

> [!NOTE] The `mustExist` and `mustNotExist` options are mutually exclusive. You cannot set both to `true` at the same time—TypeScript will catch this as a compile-time error.

### Existence validation

When `mustExist: true`, the parser verifies that the path exists on the file system:

```ts
import { path } from "@optique/run/valueparser";

// Must exist (file or directory)
const existingPath = path({ mustExist: true });

// Must be an existing file
const existingFile = path({
  mustExist: true,
  type: "file",
  metavar: "INPUT_FILE",
});

// Must be an existing directory
const existingDir = path({
  mustExist: true,
  type: "directory",
  metavar: "OUTPUT_DIR",
});
```

### Non-existence validation

When `mustNotExist: true`, the parser rejects paths that already exist on the file system. This is useful for output files where you want to prevent accidental overwrites:

```ts
import { path } from "@optique/run/valueparser";

// Output file must not exist (prevent accidental overwrites)
const outputFile = path({
  mustNotExist: true,
  type: "file",
  metavar: "OUTPUT_FILE",
});

// Output file with extension validation
const reportFile = path({
  mustNotExist: true,
  extensions: [".json", ".csv"],
  metavar: "REPORT",
});

// Combine with allowCreate to also check parent directory
const logFile = path({
  mustNotExist: true,
  allowCreate: true,
  metavar: "LOG_FILE",
});
```

### File creation validation

With `allowCreate: true`, the parser validates that the parent directory exists for new files:

```ts
import { path } from "@optique/run/valueparser";

// Allow creating new files (parent directory must exist)
const newFile = path({
  allowCreate: true,
  type: "file",
  metavar: "LOG_FILE",
});

// Combination: file can be new or existing
const flexibleFile = path({
  type: "file",
  allowCreate: true,
  extensions: [".log", ".txt"],
});
```

### Extension filtering

Restrict file paths to specific extensions using the `extensions` option:

```ts
import { path } from "@optique/run/valueparser";

// Configuration files only
const configFile = path({
  mustExist: true,
  type: "file",
  extensions: [".json", ".yaml", ".yml", ".toml"],
  metavar: "CONFIG_FILE",
});

// Image files only
const imageFile = path({
  mustExist: true,
  type: "file",
  extensions: [".jpg", ".jpeg", ".png", ".gif", ".webp"],
  metavar: "IMAGE_FILE",
});

// Script files (existing or new)
const scriptFile = path({
  allowCreate: true,
  type: "file",
  extensions: [".js", ".ts", ".py", ".sh"],
  metavar: "SCRIPT",
});
```

### Error messages

The `path()` parser provides specific error messages for different validation failures:

```bash
$ myapp --config "nonexistent.json"
Error: Path nonexistent.json does not exist.

$ myapp --input "directory_not_file"
Error: Expected a file, but directory_not_file is not a file.

$ myapp --config "config.txt"
Error: Expected file with extension .json, .yaml, .yml, got .txt.

$ myapp --output "new_file/in/nonexistent/dir.txt"
Error: Parent directory new_file/in/nonexistent does not exist.

$ myapp --output "existing_file.txt"
Error: Path existing_file.txt already exists.
```

## Creating custom value parsers

When the built-in value parsers don't meet your needs, you can create custom value parsers by implementing the `ValueParser<T>` interface. Custom parsers integrate seamlessly with Optique's type system and provide the same error handling and help text generation as built-in parsers.

### ValueParser interface

The `ValueParser<M, T>` interface defines four required properties plus a mode marker, and two optional methods:

```ts
import type { Mode, ModeValue, NonEmptyString, ValueParserResult } from "@optique/core/valueparser";
interface ValueParser<M extends Mode, T> {
  readonly mode: M;
  readonly metavar: NonEmptyString;
  readonly placeholder: T;
  parse(input: string): ModeValue<M, ValueParserResult<T>>;
  format(value: T): string;
  normalize?(value: T): T;
  validate?(value: T): ValueParserResult<T>;
}
```

`mode` : The parser's runtime execution mode. Use `"sync"` for value parsers that return values directly and `"async"` for value parsers that return `Promise`s. Unlike parser type markers such as `$valueType` and `$stateType`, this field is consumed at runtime.

`metavar` : The placeholder text shown in help messages (usually uppercase). Must be a non-empty string—TypeScript will reject empty string literals at compile time, and factory functions will throw `TypeError` at runtime if given an empty string.

`placeholder` : A type-appropriate stand-in value of type `T`. During phase-one parsing (e.g., while a prompt is deferred), this value keeps downstream combinators and `map()` transforms working with the expected shape. Before phase-two context collection, deferred values may still be replaced with `undefined`, so contexts must not rely on seeing the placeholder itself. It does not need to be meaningful—only a valid inhabitant of the result type that will not crash downstream transforms.

`parse()` : Converts string input to typed value or returns error

`format()` : Converts typed value back to string for display

`normalize()` : Optional. Canonicalizes a value of type `T` according to the parser's configuration (e.g., case conversion, separator normalization). Built-in implementations delegate to `parse()` internally and return invalid values unchanged when parsing fails. When present, `withDefault()` calls this on default values so that runtime defaults match the representation that `parse()` would produce.

    > [!NOTE]
    > For dependency-derived value parsers (`deriveFrom()`,
    > `dependency().derive()`), `normalize()` uses the default dependency
    > value to build the inner parser, not the dependency value resolved
    > during the current parse—the same trade-off that `format()` makes.
    > Exclusive combinators (`or()`, `longestMatch()`) and multi-source
    > combinators (`merge()`) intentionally do not forward normalization
    > because the active branch or key ownership is unknown at default time.

`validate()` : Optional. _Available since Optique 1.1.0._ Validates a value of type `T` as if it had been parsed from CLI input, returning a success result with the possibly canonicalized value or a failure with an error message. When present, `option()` and `argument()` use this method to validate fallback values (e.g. from `bindEnv()`/`bindConfig()`) instead of the generic `format()`+`parse()` round-trip. Most parsers do not need it: implement it only when the round-trip cannot faithfully express validation for some values, as with `firstOf()` whose constituents may produce overlapping string representations. Like `normalize()`, this method is synchronous regardless of the parser's mode.

### Basic custom parser

Here's a simple custom parser for IPv4 addresses:

```ts
import { message } from "@optique/core/message";
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";

interface IPv4Address {
  octets: [number, number, number, number];
  toString(): string;
}

function ipv4(): ValueParser<"sync", IPv4Address> {
  return {
    mode: "sync",
    metavar: "IP_ADDRESS",
    placeholder: {
      octets: [0, 0, 0, 0],
      toString() {
        return "0.0.0.0";
      },
    },

    parse(input: string): ValueParserResult<IPv4Address> {
      const parts = input.split(".");
      if (parts.length !== 4) {
        return {
          success: false,
          error: message`Expected IPv4 address in format a.b.c.d, but got ${input}.`,
        };
      }

      const octets: number[] = [];
      for (const part of parts) {
        const num = parseInt(part, 10);
        if (isNaN(num) || num < 0 || num > 255) {
          return {
            success: false,
            error: message`Invalid IPv4 octet: ${part}. Must be 0-255.`,
          };
        }
        octets.push(num);
      }

      return {
        success: true,
        value: {
          octets: octets as [number, number, number, number],
          toString() {
            return octets.join(".");
          },
        },
      };
    },

    format(value: IPv4Address): string {
      return value.toString();
    },
  };
}
```

### Parser with options

More sophisticated parsers can accept configuration options:

```ts
import { message } from "@optique/core/message";
import type { NonEmptyString, ValueParser, ValueParserResult } from "@optique/core/valueparser";

interface DateParserOptions {
  metavar?: NonEmptyString;
  format?: "iso" | "us" | "eu";
  allowFuture?: boolean;
}

function date(options: DateParserOptions = {}): ValueParser<"sync", Date> {
  const { metavar = "DATE", format = "iso", allowFuture = true } = options;

  return {
    mode: "sync",
    metavar,
    placeholder: new Date(0),

    parse(input: string): ValueParserResult<Date> {
      let date: Date;

      // Parse according to format
      switch (format) {
        case "iso":
          date = new Date(input);
          break;
        case "us":
          // MM/DD/YYYY format
          const usMatch = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (!usMatch) {
            return {
              success: false,
              error: message`Expected US date format MM/DD/YYYY, but got ${input}.`,
            };
          }
          date = new Date(parseInt(usMatch[3]), parseInt(usMatch[1]) - 1, parseInt(usMatch[2]));
          break;
        case "eu":
          // DD/MM/YYYY format
          const euMatch = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          if (!euMatch) {
            return {
              success: false,
              error: message`Expected EU date format DD/MM/YYYY, but got ${input}.`,
            };
          }
          date = new Date(parseInt(euMatch[3]), parseInt(euMatch[2]) - 1, parseInt(euMatch[1]));
          break;
      }

      // Validate parsed date
      if (isNaN(date.getTime())) {
        return {
          success: false,
          error: message`Invalid date: ${input}.`,
        };
      }

      // Check future constraint
      if (!allowFuture && date > new Date()) {
        return {
          success: false,
          error: message`Future dates not allowed, but got ${input}.`,
        };
      }

      return { success: true, value: date };
    },

    format(value: Date): string {
      switch (format) {
        case "iso":
          return value.toISOString().split("T")[0];
        case "us":
          return `${value.getMonth() + 1}/${value.getDate()}/${value.getFullYear()}`;
        case "eu":
          return `${value.getDate()}/${value.getMonth() + 1}/${value.getFullYear()}`;
      }
    },
  };
}

// Usage
const birthDate = date({
  format: "us",
  allowFuture: false,
  metavar: "BIRTH_DATE",
});
```

### Integration with parsers

Custom value parsers work seamlessly with Optique's parser combinators:

```ts
import { message } from "@optique/core/message";
import type { NonEmptyString, ValueParser, ValueParserResult } from "@optique/core/valueparser";

interface IPv4Address {
  octets: [number, number, number, number];
  toString(): string;
}

function ipv4(): ValueParser<"sync", IPv4Address> {
  return {
    mode: "sync",
    metavar: "IP_ADDRESS",
    placeholder: {
      octets: [0, 0, 0, 0],
      toString() {
        return "0.0.0.0";
      },
    },
    parse(input: string): ValueParserResult<IPv4Address> {
      return { success: false, error: message`` };
    },
    format(value: IPv4Address): string {
      return value.toString();
    },
  };
}

interface DateParserOptions {
  metavar?: NonEmptyString;
  format?: "iso" | "us" | "eu";
  allowFuture?: boolean;
}

function date(options: DateParserOptions = {}): ValueParser<"sync", Date> {
  const { metavar = "DATE", format = "iso", allowFuture = true } = options;
  return {
    mode: "sync",
    metavar,
    placeholder: new Date(0),
    parse(input: string): ValueParserResult<Date> {
      return { success: false, error: message`` };
    },
    format(value: Date): string {
      return "";
    },
  };
}
import { object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";

const serverConfig = object({
  address: option("--bind", ipv4()),
  startDate: argument(date({ format: "iso" })),
  port: option("-p", "--port", integer({ min: 1, max: 0xffff })),
});

// Full type safety with custom types
const config = parse(serverConfig, ["--bind", "192.168.1.100", "--port", "8080", "2023-12-25"]);

if (config.success) {
  console.log(`Binding to ${config.value.address.toString()}:${config.value.port}.`);
  console.log(`Start date: ${config.value.startDate.toDateString()}.`);
}
```

### Validation best practices

When creating custom value parsers, follow these best practices:

#### Clear error messages

Provide specific, actionable error messages that help users understand what went wrong:

```ts
import { message } from "@optique/core/message";
function _(input: string) {
  // Good: Specific and helpful
  return {
    success: false,
    error: message`Expected IPv4 address in format a.b.c.d, but got ${input}.`,
  };

  // Bad: Vague and unhelpful
  return {
    success: false,
    error: message`Invalid input.`,
  };
}
```

#### Comprehensive validation

Validate all aspects of your input format:

```ts
import { message } from "@optique/core/message";
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
function parseValue<T>(i: string): T;
const formatError = message``;
const boundsError = message``;
const semanticError = message``;
function correctFormat(input: string): boolean;
function withinBounds(input: string): boolean;
function semanticallyValid(input: string): boolean;
function parser<T>(placeholder: T): ValueParser<"sync", T> {
  return {
    mode: "sync",
    metavar: "VALUE",
    // Generic T has no intrinsic default, so accept a stand-in from the caller.
    placeholder,
    format() {
      return "";
    },
    parse(input: string): ValueParserResult<T> {
      // 1. Format validation
      if (!correctFormat(input)) {
        return { success: false, error: formatError };
      }

      // 2. Range/constraint validation
      if (!withinBounds(input)) {
        return { success: false, error: boundsError };
      }

      // 3. Semantic validation
      if (!semanticallyValid(input)) {
        return { success: false, error: semanticError };
      }

      return { success: true, value: parseValue(input) };
    },
  };
}
```

#### Consistent metavar naming

Use descriptive, uppercase metavar names that clearly indicate the expected input:

```ts
// Good metavar examples
metavar: "EMAIL";
metavar: "FILE";
metavar: "PORT";
metavar: "UUID";

// Poor metavar examples
metavar: "input";
metavar: "value";
metavar: "thing";
```

Custom value parsers extend Optique's type safety and validation capabilities to handle domain-specific data types while maintaining consistency with the built-in parsers and providing excellent integration with TypeScript's type system.

## Async value parsers

_This API is available since Optique 0.9.0._

Value parsers can operate in either synchronous (`"sync"`) or asynchronous (`"async"`) mode. The mode is declared via the `mode` property, which affects the return types of the `parse()` and `suggest()` methods.

All built-in value parsers are synchronous, but you can create async parsers for scenarios like:

- Validating values against a remote API
- Reading configuration from external sources
- Performing I/O-based validation (e.g., checking DNS records)

### Creating async value parsers

An async value parser declares `mode: "async"` and returns a `Promise` from its `parse()` method:

```ts
import { type ValueParser, type ValueParserResult } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

// An async value parser that validates a URL by checking if it's reachable
function reachableUrl(): ValueParser<"async", URL> {
  return {
    mode: "async",
    metavar: "URL",
    placeholder: new URL("http://0.invalid"),
    async parse(input: string): Promise<ValueParserResult<URL>> {
      // First validate URL format
      let url: URL;
      try {
        url = new URL(input);
      } catch {
        return {
          success: false,
          error: message`Invalid URL format: ${input}.`,
        };
      }

      // Then check if the URL is reachable
      try {
        const response = await fetch(url, { method: "HEAD" });
        if (!response.ok) {
          return {
            success: false,
            error: message`URL ${input} returned status ${response.status.toString()}.`,
          };
        }
      } catch (e) {
        return {
          success: false,
          error: message`Could not reach URL ${input}.`,
        };
      }

      return { success: true, value: url };
    },
    format(value: URL): string {
      return value.toString();
    },
  };
}
```

### Mode propagation

When you use an async value parser with primitives and combinators, the mode automatically propagates through the parser tree. If any value parser in a composite parser is async, the entire parser becomes async:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

declare function reachableUrl(): ValueParser<"async", URL>;
// This parser is async because reachableUrl() is async
const parser = object({
  endpoint: option("--endpoint", reachableUrl()), // async
  name: option("-n", "--name", string()), // sync
});
// parser.mode is "async"
```

The mode is tracked at compile time through TypeScript's type system, ensuring type safety when working with async parsers.

### Parsing with async parsers

For async parsers, use `parseAsync()` instead of `parse()`:

```ts
import type { Parser, ValueParser, ValueParserResult } from "@optique/core";
import { message } from "@optique/core/message";
import { object } from "@optique/core/constructs";
import { parseAsync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

declare function reachableUrl(): ValueParser<"async", URL>;
const parser = object({
  endpoint: option("--endpoint", reachableUrl()),
  name: option("-n", "--name", string()),
});
// parseAsync() returns a Promise
const result = await parseAsync(parser, ["--endpoint", "https://api.example.com"]);

if (result.success) {
  console.log(`Connecting to ${result.value.endpoint.toString()}.`);
}
```

The `parseAsync()` function works with both sync and async parsers, always returning a `Promise`. For sync-only parsers, use `parseSync()` which returns the result directly.

### Async suggestions

Async value parsers can also provide async completion suggestions by returning an `AsyncIterable` from the `suggest()` method:

```ts
import type { Suggestion, ValueParser, ValueParserResult } from "@optique/core";
import { message } from "@optique/core/message";

// A value parser that suggests valid user IDs from a remote service
function userId(): ValueParser<"async", string> {
  return {
    mode: "async",
    metavar: "USER_ID",
    placeholder: "",
    async parse(input: string): Promise<ValueParserResult<string>> {
      // Validate against remote service...
      return { success: true, value: input };
    },
    format(value: string): string {
      return value;
    },
    async *suggest(prefix: string): AsyncIterable<Suggestion> {
      // Fetch matching user IDs from remote service
      const response = await fetch(
        `https://api.example.com/users?prefix=${encodeURIComponent(prefix)}`,
      );
      const users = (await response.json()) as { id: string; name: string }[];

      for (const user of users) {
        yield {
          kind: "literal",
          text: user.id,
          description: message`${user.name}`,
        };
      }
    },
  };
}
```

Similarly, use `suggestAsync()` to get suggestions from async parsers:

```ts
import type { Parser, ValueParser, ValueParserResult } from "@optique/core";
import { message } from "@optique/core/message";
import { suggestAsync } from "@optique/core/parser";
import { argument } from "@optique/core/primitives";

declare function userId(): ValueParser<"async", string>;
const parser = argument(userId());
// suggestAsync() returns a Promise with an array of suggestions
const suggestions = await suggestAsync(parser, ["us"]);

for (const suggestion of suggestions) {
  if (suggestion.kind === "literal") {
    console.log(suggestion.text);
  }
}
```

## Completion suggestions

_This API is available since Optique 0.6.0._

Value parsers can implement an optional `suggest()` method to provide intelligent completion suggestions for shell completion. This method enables users to discover valid values by pressing Tab, improving usability and reducing input errors.

### Built-in parser suggestions

Many built-in value parsers automatically provide completion suggestions:

```ts
import { choice, locale, url } from "@optique/core/valueparser";
import { timeZone } from "@optique/temporal";

// Choice parser suggests all available options
const format = choice(["json", "yaml", "xml"]);
// Completing "j" suggests: ["json"]

// URL parser suggests protocol completions when allowedProtocols is set
const apiUrl = url({ allowedProtocols: ["https:", "http:"] });
// Completing "ht" suggests: ["http://", "https://"]

// Locale parser suggests common locale identifiers
const userLocale = locale();
// Completing "en" suggests: ["en", "en-US", "en-GB", "en-CA", ...]

// Timezone parser uses Intl.supportedValuesOf for dynamic suggestions
const timezone = timeZone();
// Completing "America/" suggests: ["America/New_York", "America/Chicago", ...]
```

### Custom suggestion implementation

Implement the `suggest()` method in custom value parsers to provide domain-specific completions:

```ts
import { type ValueParser, type ValueParserResult } from "@optique/core/valueparser";
import { type Suggestion } from "@optique/core/parser";
import { message } from "@optique/core/message";

function httpMethod(): ValueParser<"sync", string> {
  const methods = ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"];

  return {
    mode: "sync",
    metavar: "METHOD",
    placeholder: "",
    parse(input: string): ValueParserResult<string> {
      const method = input.toUpperCase();
      if (methods.includes(method)) {
        return { success: true, value: method };
      }
      return {
        success: false,
        // Note: For proper formatting of choice lists, see the "Formatting choice lists"
        // section in the Concepts guide on Messages
        error: message`Invalid HTTP method: ${input}. Valid methods: ${methods.join(", ")}.`,
      };
    },
    format(value: string): string {
      return value;
    },
    *suggest(prefix: string): Iterable<Suggestion> {
      for (const method of methods) {
        if (method.toLowerCase().startsWith(prefix.toLowerCase())) {
          yield {
            kind: "literal",
            text: method,
            description: message`HTTP ${method} request method`,
          };
        }
      }
    },
  };
}
```

### File completion delegation

For file and directory inputs, delegate completion to the shell's native file system integration using file-type suggestions:

```ts
import { type ValueParser, type ValueParserResult } from "@optique/core/valueparser";
import { type Suggestion } from "@optique/core/parser";
import { message } from "@optique/core/message";

function configFile(): ValueParser<"sync", string> {
  return {
    mode: "sync",
    metavar: "CONFIG",
    placeholder: "",
    parse(input: string): ValueParserResult<string> {
      // Validation logic here
      return { success: true, value: input };
    },
    format(value: string): string {
      return value;
    },
    *suggest(prefix: string): Iterable<Suggestion> {
      yield {
        kind: "file",
        type: "file",
        extensions: [".json", ".yaml", ".yml"],
        includeHidden: false,
        description: message`Configuration file`,
      };
    },
  };
}
```

The `suggest()` method receives the current input prefix and should yield `Suggestion` objects. The shell completion system handles filtering and display, while native file completion provides better performance and platform-specific behavior for file system operations.

Completion suggestions improve user experience by making CLI applications more discoverable and reducing typing errors, while maintaining the same type safety and validation guarantees as the parsing logic.

# Modifying combinators

Modifying combinators enhance and transform existing parsers without changing their core parsing logic. They act as decorators or wrappers that add new capabilities: making parsers optional, providing default values, transforming results, or allowing multiple occurrences. This compositional approach allows you to build exactly the CLI behavior you need by combining simple, focused modifiers.

The power of modifying combinators lies in their composability. You can chain them together to create sophisticated parsing behavior while maintaining full type safety. TypeScript automatically infers how each modifier affects the result type, so you get complete type information without manual annotations.

Each modifier preserves the original parser's essential characteristics—like priority and usage information—while extending its behavior. This ensures that modified parsers integrate seamlessly with Optique's priority system and help text generation.

## Fluent modifier style

_This API is available since Optique 1.2.0._

Modifier functions can also be called as methods on parsers returned by Optique's built-in parser factories. This is an alternative style for the same operations: method calls delegate to the standalone modifier functions, and the standalone form remains the common denominator for every `Parser`.

```ts
import { option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";

const port = option("--port", integer())
  .map((value) => value + 1)
  .withDefault(3001);
```

Use the standalone functions when you are working with an arbitrary parser whose type is only known as `Parser`, or when you prefer the explicit wrapper style:

```ts
import { map, withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";

const port = withDefault(
  map(option("--port", integer()), (value) => value + 1),
  3001,
);
```

## `optional()` parser

The `optional()` modifier makes any parser optional, allowing parsing to succeed even when the wrapped parser fails to match. If the wrapped parser succeeds, `optional()` returns its value. If it fails, `optional()` returns `undefined` without consuming any input or reporting an error.

When `optional()` wraps a dependency source, Optique still tracks that source through the shared dependency runtime. A missing optional source therefore remains visible to derived parsers as “not provided” rather than becoming a special wrapper-specific state.

When the wrapped parser produces its value during completion rather than argument matching—for example, `constant()`, or `bindEnv()`/`bindConfig()` wrappers that resolve from environment variables or configuration files—`optional()` preserves that completed value. It only yields `undefined` when the wrapped parser is genuinely absent (no CLI match and no fallback source could produce a value).

```ts
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  name: option("-n", "--name", string()), // Required
  email: optional(option("-e", "--email", string())), // Optional
  verbose: option("-v", "--verbose"), // Required boolean
});
```

### Type transformation

The `optional()` modifier transforms the result type from `T` to `T | undefined`. This forces you to handle the case where the value might not be present, preventing runtime errors from assuming values exist:

```ts
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { type InferValue, parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  name: option("-n", "--name", string()), // Required
  email: optional(option("-e", "--email", string())), // Optional
  verbose: option("-v", "--verbose"), // Required boolean
});
const config = parse(parser, ["--name", "Alice", "--verbose"]);

if (config.success) {
  console.log(`Name: ${config.value.name}.`); // Safe: always present
  console.log(`Verbose: ${config.value.verbose}.`); // Safe: always present

  // Must check for undefined
  if (config.value.email) {
    console.log(`Email: ${config.value.email}.`); // Safe: checked first
  } else {
    console.log("No email provided.");
  }
}
```

### Usage patterns

The `optional()` modifier is ideal when:

- A parameter might or might not be provided
- You want to explicitly handle the “not provided” case
- The absence of a value has semantic meaning in your application

```ts
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";
const backupConfig = object({
  source: argument(string({ metavar: "SRC" })), // Required source
  destination: argument(string({ metavar: "DEST" })), // Required destination
  compression: optional(option("-c", "--compress", choice(["gzip", "bzip2"]))),
  encrypt: optional(option("--encrypt", string({ metavar: "KEY_FILE" }))),
});

const config = parse(backupConfig, ["-c", "src", "dest"]);

// Handle optional parameters explicitly
if (config.success) {
  const { source, destination, compression, encrypt } = config.value;

  console.log(`Backing up ${source} to ${destination}.`);

  if (compression) {
    console.log(`Using ${compression} compression.`);
  }

  if (encrypt) {
    console.log(`Encrypting with key from ${encrypt}.`);
  }
}
```

## `withDefault()` parser

The `withDefault()` modifier provides a default value when the wrapped parser fails to match. The result type is a union of the parser's result type and the default value's type (`T | TDefault`). This allows for flexible default values that can be different types from what the parser produces, enabling patterns like conditional option structures.

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { withDefault } from "@optique/core/modifiers";
import { cpus } from "node:os";

const parser = object({
  host: withDefault(option("-h", "--host", string()), "localhost"),
  port: withDefault(option("-p", "--port", integer()), 8080),
  workers: withDefault(option("-w", "--workers", integer()), () => cpus().length),
});
```

### Union type patterns

When the default value is a different type from the parser result, `withDefault()` creates a union type. This is particularly useful for conditional CLI structures:

```ts
import { object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { flag, option } from "@optique/core/primitives";
import { run } from "@optique/run";

// Parser that produces complex object when flag is present
const complexParser = object({
  flag: flag("-f", "--flag"),
  dependentOption: option("-d", "--dependent", {
    /* ... */
  }),
});

// Default value with different structure
const conditionalParser = withDefault(complexParser, { flag: false as const });

// Result is a union type that handles both cases
type Result = InferValue<typeof conditionalParser>;

const result: Result = run(conditionalParser);
```

### Static vs dynamic defaults

The `withDefault()` modifier supports both static values and factory functions:

```ts
import { withDefault } from "@optique/core/modifiers";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { choice, integer, string } from "@optique/core/valueparser";
import os from "node:os";
// Static defaults
const staticDefaults = object({
  timeout: withDefault(option("--timeout", integer()), 30),
  format: withDefault(option("--format", choice(["json", "yaml"])), "json"),
});

// Dynamic defaults (computed when needed)
const dynamicDefaults = object({
  timestamp: withDefault(option("--time", string()), () => new Date().toISOString()),
  tempDir: withDefault(option("--temp", string()), () => os.tmpdir()),
  cores: withDefault(option("--cores", integer()), () => os.cpus().length),
});
```

Dynamic defaults are useful when:

- The default value depends on runtime conditions
- You want to compute expensive defaults only when needed
- The default value might change between invocations

When `withDefault()` wraps a dependency source, the default also participates in dependency resolution. Derived parsers see the same fallback value that the user-facing parser returns, even through larger compositions such as `object()` or `merge()`. One exception is `map()`: once a source value has been transformed anywhere in the wrapper chain, `withDefault()` only supplies a fallback for the mapped output. This applies both to `withDefault(map(source), ...)` and to `map(withDefault(source), ...)`. In either form, the default does not invent a dependency-source value for downstream derived parsers.

The configured default applies only when the wrapped parser produces no value at all. If the wrapped parser resolves a value during completion—from `constant()`, from an environment variable through `bindEnv()`, or from a configuration file through `bindConfig()`—that value wins over the configured default. The default is the fallback for the wrapped parser's entire resolution chain, not just for the CLI argument path.

### Default normalization

When the underlying value parser implements `normalize()`, `withDefault()` automatically normalizes default values so they match the representation that `parse()` would produce. For example, a `macAddress()` parser configured with `case: "lower"` will lowercase a default MAC address:

```ts
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { macAddress } from "@optique/core/valueparser";
import { parse } from "@optique/core/parser";
const parser = withDefault(
  option("--mac", macAddress({ case: "lower", outputSeparator: ":" })),
  "AA-BB-CC-DD-EE-FF",
);
const result = parse(parser, []);
// When --mac is omitted, the default is normalized to "aa:bb:cc:dd:ee:ff"
```

Built-in parsers that implement `normalize()` include `macAddress()` (case and separator normalization) and `domain()` (lowercase normalization). Custom value parsers can implement `normalize()` to opt into this behavior.

### Error handling

_This API is available since Optique 0.5.0._

When using function-based defaults, the `withDefault()` modifier automatically catches any errors thrown in the callback and converts them to parser-level errors. This allows you to handle validation failures (like missing environment variables) directly at the parser level:

```ts
import { object } from "@optique/core/constructs";
import { envVar, message } from "@optique/core/message";
import { withDefault, WithDefaultError } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string, url } from "@optique/core/valueparser";
const parser = object({
  // Regular error handling - converted to plain text
  apiUrl: withDefault(option("--url", url()), () => {
    if (!process.env.API_URL) {
      throw new Error("Environment variable API_URL is not set.");
    }
    return new URL(process.env.API_URL);
  }),

  // Rich formatting with WithDefaultError
  configPath: withDefault(option("--config", string()), () => {
    throw new WithDefaultError(message`Environment variable ${envVar("CONFIG_PATH")} is not set.`);
  }),
});
```

For structured error messages with rich formatting, use the `WithDefaultError` class which accepts a `Message` object instead of a plain string:

```ts
import { object } from "@optique/core/constructs";
import { WithDefaultError, withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { envVar, message } from "@optique/core/message";
import { string } from "@optique/core/valueparser";
const configParser = withDefault(option("--database-url", string()), () => {
  const envValue = process.env.DATABASE_URL;
  if (!envValue) {
    throw new WithDefaultError(
      message`Environment variable ${envVar("DATABASE_URL")} is required but not set.`,
    );
  }
  return envValue;
});
```

This approach provides several benefits:

- _Parser-level validation_: Errors are caught and reported as parsing failures rather than runtime exceptions
- _Consistent error formatting_: Errors are displayed using Optique's standard error formatting and colors
- _Rich error messages_: Use `WithDefaultError` with `Message` objects for structured error content with highlighting and formatting

### Custom help display messages

_This API is available since Optique 0.5.0._

The `withDefault()` modifier accepts an optional third parameter to customize how default values are displayed in help text. This allows you to show descriptive text instead of actual default values, which is particularly useful for environment variables or computed defaults:

```ts
import { object } from "@optique/core/constructs";
import { message, envVar } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string, url } from "@optique/core/valueparser";
const parser = object({
  // Show custom help text instead of actual URL
  apiUrl: withDefault(option("--api-url", url()), new URL("https://api.example.com"), {
    message: message`Default API endpoint`,
  }),

  // Show environment variable name in help
  token: withDefault(option("--token", string()), () => process.env.API_TOKEN || "", {
    message: message`${envVar("API_TOKEN")}`,
  }),

  // Show descriptive text for computed defaults
  workers: withDefault(option("--workers", integer()), () => require("os").cpus().length, {
    message: message`Number of CPU cores`,
  }),
});
```

When the custom `message` is provided, it will be displayed in the help output instead of the actual default value:

```
Options:
  --api-url URL    API endpoint [Default API endpoint]
  --token STRING   Authentication token [API_TOKEN]
  --workers INT    Number of workers [Number of CPU cores]
```

The `message` parameter accepts a [`Message`](#structured-messages) object, which supports rich formatting with colors, environment variables, option names, and other structured elements. This ensures consistent styling with the rest of Optique's help output.

### Usage patterns

The `withDefault()` modifier is ideal when:

- You want to provide sensible defaults for optional parameters
- You need different default types than the parser produces (union types)
- You're building conditional CLI structures with dependent options
- The default value is meaningful and commonly used
- You want to customize how defaults are displayed in help text
- You need to show descriptive text for environment variables or computed defaults

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, integer, string } from "@optique/core/valueparser";
class Server {
  constructor(config: {
    name: string;
    host: string;
    port: number;
    logLevel: "debug" | "info" | "warn" | "error";
    maxConnections: number;
  }) {}
}
const serverConfig = object({
  // Required parameters
  name: option("-n", "--name", string()),

  // Optional with defaults - no undefined handling needed
  host: withDefault(option("-h", "--host", string()), "0.0.0.0"),
  port: withDefault(option("-p", "--port", integer({ min: 1, max: 0xffff })), 3000),
  logLevel: withDefault(
    option("--log-level", choice(["debug", "info", "warn", "error"])),
    "info" as const,
  ),
  maxConnections: withDefault(option("--max-conn", integer({ min: 1 })), 100),
});

// Clean usage without undefined checks
const config = parse(serverConfig, ["--name", "my-server", "--port", "8080"]);
if (config.success) {
  const server = new Server({
    name: config.value.name,
    host: config.value.host, // Always "0.0.0.0" if not specified
    port: config.value.port, // 8080 from input
    logLevel: config.value.logLevel, // Always "info" if not specified
    maxConnections: config.value.maxConnections, // Always 100 if not specified
  });
}

// Help output will show actual default values:
// Options:
//   -h, --host STRING        Server host [0.0.0.0]
//   -p, --port INTEGER       Server port [3000]
//   --log-level LEVEL        Log level [info]
//   --max-conn INTEGER       Max connections [100]
```

### Dependent options with union types

A powerful pattern uses `withDefault()` with different types to create conditional CLI structures where options depend on flags:

```ts
import { object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { flag, option } from "@optique/core/primitives";

// Define conditional configuration
const parser = withDefault(
  object({
    flag: flag("-f", "--flag"),
    dependentFlag: option("-d", "--dependent-flag"),
    dependentFlag2: option("-d2", "--dependent-flag-2"),
  }),
  { flag: false as const } as const,
);

// Result type is automatically inferred as a union
type Config =
  | { readonly flag: false }
  | {
      readonly flag: true;
      readonly dependentFlag: boolean;
      readonly dependentFlag2?: boolean;
    };

// Usage handles both cases cleanly
const result = parse(parser, []);
if (result.success) {
  if (result.value.flag) {
    // TypeScript knows dependent flags are available
    console.log(`Dependent flag: ${result.value.dependentFlag}.`);
    if (result.value.dependentFlag2) {
      console.log(`Second dependent flag: ${result.value.dependentFlag2}.`);
    }
  } else {
    // TypeScript knows this is the simple case
    console.log("Flag is disabled.");
  }
}
```

## `deferredValue()` parser

_This API is available since Optique 1.2.0._

`withDefault()` resolves its fallback while parsing. Sometimes that is too early. A value might come from an interactive prompt, a network call, or a lookup that only one branch of the command ever reaches. `deferredValue()` keeps the value the wrapped parser produces, usually from the command line, but leaves the fallback unresolved until the handler asks for it.

The wrapped field becomes a function instead of a scalar. Calling it returns the value the wrapped parser produced, or runs the fallback resolver when the wrapped parser produced none. Because the fallback runs at handler time, a failing prompt or a failed lookup is a handler error rather than a parse error. A value that is specified but invalid still fails during parsing, the same as any other option.

```ts
declare function deploy(options: { readonly apiToken: string }): Promise<void>;
declare function promptForApiToken(serviceName: string): Promise<string>;
const argv: string[] = [];
import { object } from "@optique/core/constructs";
import { deferredValue } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { flag, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  deploy: flag("--deploy"),
  serviceName: option("--service-name", string()),
  apiToken: deferredValue(
    option("--api-token", string()),
    ({ serviceName }: { readonly serviceName: string }) => promptForApiToken(serviceName),
  ),
});

const result = parse(parser, argv);
if (result.success && result.value.deploy) {
  // The prompt only runs on the deployment branch.
  const apiToken = await result.value.apiToken({
    serviceName: result.value.serviceName,
  });
  await deploy({ apiToken });
}
```

The wrapped option keeps its place in usage and help, exactly like `optional()`. Only the result type changes: `apiToken` is a `DeferredValue<string, { serviceName: string }>` rather than a `string`.

Optique infers the fallback's argument type and makes it the argument the handler must pass. The call stays type-checked, and the fallback can be synchronous or asynchronous regardless of whether the wrapped parser is. When the fallback takes no argument, the deferred value is callable with no argument too.

### Knowing which branch was taken

A `source` property records the branch without running the function. It is `"specified"` when the wrapped parser produced a value, whether from the command line or a source such as `bindEnv()`/`bindConfig()`, and `"fallback"` otherwise. Because a missing value is reported as `undefined`, a wrapped parser that yields `undefined` is treated as having produced no value and selects the fallback. This is useful in tests, logs, and diagnostics.

```ts
import { object } from "@optique/core/constructs";
import { deferredValue } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  apiToken: deferredValue(option("--api-token", string()), () => "from-keychain"),
});

const provided = parse(parser, ["--api-token", "abc"]);
if (provided.success) {
  provided.value.apiToken.source; // "specified"
  await provided.value.apiToken(); // "abc"
}

const omitted = parse(parser, []);
if (omitted.success) {
  omitted.value.apiToken.source; // "fallback"
  await omitted.value.apiToken(); // runs the resolver
}
```

### Memoizing the fallback

Every call runs the fallback again by default, which matches the fact that the result is a function. For a prompt or an expensive lookup, pass `{ memoize: true }` to reuse the first resolved value, or the in-flight promise when calls overlap. A rejected fallback is never cached, so the next call retries it. The `"specified"` branch is already a constant function, so memoization only affects the fallback branch.

```ts
declare function promptForApiToken(): Promise<string>;
import { object } from "@optique/core/constructs";
import { deferredValue } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  apiToken: deferredValue(option("--api-token", string()), () => promptForApiToken(), {
    memoize: true,
  }),
});
```

### Identifying deferred values

In ordinary code the static type already tells you whether a field is a `DeferredValue`. When you only have an `unknown` value, such as inside a generic result walker or a test helper, `isDeferredValue()` recognizes the values `deferredValue()` produces.

```ts
import { isDeferredValue } from "@optique/core/modifiers";

function describe(value: unknown): string {
  if (isDeferredValue(value)) {
    return `deferred (${value.source})`;
  }
  return String(value);
}
```

## `map()` parser

The `map()` modifier transforms the parsed result using a mapping function while preserving the original parser's logic. This allows you to convert values to different types, apply formatting, or compute derived values without changing how the parsing itself works.

```ts
import { object } from "@optique/core/constructs";
import { map, multiple } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

const parser = object({
  // Transform boolean flag to its inverse
  disallow: map(option("--allow"), (allowFlag) => !allowFlag),
  // Transform string to uppercase
  upperName: map(option("-n", "--name", string()), (name) => name.toUpperCase()),
  // Transform integer to formatted string
  portDisplay: map(option("-p", "--port", integer()), (port) => `port:${port}`),
  // Transform multiple values
  tags: map(
    multiple(option("-t", "--tag", string())),
    (tags) => new Set(tags.map((tag) => tag.toLowerCase())),
  ),
});
```

### Transformation patterns

The `map()` modifier supports various transformation patterns:

```ts
import { map, multiple } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
// Type conversions
const convertedValue = map(option("--count", integer()), (count) => BigInt(count));

// Data structure transformations
const keyValuePairs = map(multiple(option("-D", string())), (pairs) =>
  Object.fromEntries(pairs.map((pair) => pair.split("="))),
);

// Validation transformations
const validatedEmail = map(option("--email", string()), (email) => {
  if (!email.includes("@")) throw new Error(`Invalid email: ${email}`);
  return email.toLowerCase();
});

// Computed values
const expiryTime = map(
  option("--ttl", integer()),
  (ttlSeconds) => new Date(Date.now() + ttlSeconds * 1000),
);
```

> [!IMPORTANT] The `transform` function must not mutate its input. During deferred prompt resolution, object and array values may be shared placeholder references, and in-place mutations would corrupt the placeholder for subsequent parses. Always return a new value:
>
> ```ts
> // ✅ Correct — creates a new object
> map(parser, (v) => ({ ...v, host: "override" }));
>
> // ❌ Wrong — mutates the input in place
> map(parser, (v) => {
>   v.host = "override";
>   return v;
> });
> ```

## `multiple()` parser

The `multiple()` modifier allows a parser to match multiple times, collecting all results into an array. This is essential for CLI options that can be repeated, such as multiple input files, include paths, or environment variables.

```ts
import { object } from "@optique/core/constructs";
import { multiple } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  // Multiple files (at least 1 required)
  files: multiple(argument(string()), { min: 1, max: 5 }),
  // Multiple include paths (optional)
  includes: multiple(option("-I", "--include", string())),
  // Multiple environment variables (optional)
  env: multiple(option("-e", "--env", string())),
});
```

### Constraint options

The `multiple()` modifier accepts constraint options—`min` and `max`—to control how many occurrences are required:

```ts
import { multiple } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
// Exactly 2-4 files required
const requiredFiles = multiple(argument(string()), { min: 2, max: 4 });

// At least 1 server required
const servers = multiple(option("--server", string()), { min: 1 });

// At most 3 retries allowed
const retries = multiple(option("--retry", integer()), { max: 3 });
```

### Default behavior

When no matches are found, `multiple()` returns an empty array rather than failing. This makes repeated options truly optional:

```ts
import { object } from "@optique/core/constructs";
import { multiple } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const parser = object({
  // These all return empty arrays when not provided
  headers: multiple(option("-H", "--header", string())),
  excludes: multiple(option("-x", "--exclude", string())),
  defines: multiple(option("-D", "--define", string())),
});

const config = parse(parser, ["-H", "Accept: text/plain"]);

// Safe to use without checking - arrays are always present
if (config.success) {
  config.value.headers.forEach((header) => console.log(`Header: ${header}.`));
  console.log(`Found ${config.value.excludes.length} exclusions.`);
}
```

## `nonEmpty()` parser

_This API is available since Optique 0.10.0._

The `nonEmpty()` modifier requires the wrapped parser to consume at least one input token to succeed. If the wrapped parser succeeds without consuming any tokens, `nonEmpty()` fails with an error. This is particularly useful with [`longestMatch()`](#longestmatch-parser) for implementing conditional default values.

```ts
import { longestMatch, object } from "@optique/core/constructs";
import { nonEmpty, optional, withDefault } from "@optique/core/modifiers";
import { constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

// Without nonEmpty(): activeParser always wins (consumes 0 tokens)
// With nonEmpty(): helpParser wins when no options are provided
const activeParser = nonEmpty(
  object({
    mode: constant("active" as const),
    cwd: withDefault(option("--cwd", string()), "./default"),
    key: optional(option("--key", string())),
  }),
);

const helpParser = object({
  mode: constant("help" as const),
});

const parser = longestMatch(activeParser, helpParser);
// cli           → helpParser matches (activeParser fails with nonEmpty)
// cli --key foo → activeParser matches (consumes tokens)
```

### Type transformation

The `nonEmpty()` modifier does not change the result type. It simply adds a constraint that prevents parsers with only default values from matching when no input is provided:

```ts
import { nonEmpty } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";

const baseParser = option("-v", "--verbose");
const nonEmptyParser = nonEmpty(baseParser);

type BaseResult = InferValue<typeof baseParser>;

type NonEmptyResult = InferValue<typeof nonEmptyParser>;

// Both types are `boolean` - nonEmpty() does not change the type
```

### Usage patterns

The `nonEmpty()` modifier is ideal when:

- You want to distinguish between “no input” and “input with defaults”
- You're using `longestMatch()` to provide different behaviors based on whether options were explicitly provided
- You need a fallback branch (like help or default mode) when no options are given

```ts
import { longestMatch, object } from "@optique/core/constructs";
import { nonEmpty, optional, withDefault } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { constant, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
const serverConfig = nonEmpty(
  object({
    mode: constant("server" as const),
    host: withDefault(option("--host", string()), "localhost"),
    port: withDefault(option("--port", integer()), 3000),
  }),
);

const helpConfig = object({
  mode: constant("help" as const),
});

const parser = longestMatch(serverConfig, helpConfig);

// No options: help mode
const helpResult = parse(parser, []);
if (helpResult.success && helpResult.value.mode === "help") {
  console.log("No options provided. Showing help.");
}

// With options: server mode with defaults applied
const serverResult = parse(parser, ["--port", "8080"]);
if (serverResult.success && serverResult.value.mode === "server") {
  console.log(`Starting server on ${serverResult.value.host}:${serverResult.value.port}.`);
}
```

### Combining with other modifiers

The `nonEmpty()` modifier works well with other modifiers. You can wrap complex parsers built with `object()`, `withDefault()`, and `optional()`:

```ts
import { object } from "@optique/core/constructs";
import { multiple, nonEmpty, optional, withDefault } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
const configParser = nonEmpty(
  object({
    // Accepts zero or more files, but nonEmpty ensures at least one token overall
    files: multiple(argument(string({ metavar: "FILE" }))),
    // Optional with default
    timeout: withDefault(option("--timeout", integer()), 30),
    // Pure optional
    verbose: optional(option("-v", "--verbose")),
  }),
);

// Fails: nonEmpty requires at least one consumed token
const emptyResult = parse(configParser, []);
console.log(emptyResult.success); // false

// Succeeds: file argument is provided
const validResult = parse(configParser, ["input.txt"]);
console.log(validResult.success); // true
```

# Construct combinators

Construct combinators are the high-level combinators that compose multiple parsers into complex, structured CLI interfaces. While primitive parsers handle individual options and arguments, construct combinators orchestrate them into cohesive applications with sophisticated behavior patterns like mutually exclusive commands, structured configuration, and modular option groups.

Understanding construct combinators is essential for building real-world CLI applications. They provide the architectural patterns you need to create maintainable, user-friendly interfaces that can grow in complexity without becoming unwieldy. Each construct combinator follows Optique's compositional philosophy: complex behavior emerges from combining simple, well-understood pieces.

The power of construct combinators lies in their ability to preserve full type safety while enabling complex composition. TypeScript automatically infers the result types of even deeply nested parser structures, ensuring that your parsed CLI data is fully typed without manual type annotations.

## `object()` parser

The `object()` parser combines multiple named parsers into a single parser that produces a structured object. This is the primary way to group related options and arguments into logical units, creating the foundation for most CLI applications.

```ts
import { object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

const serverConfig = object({
  name: argument(string({ metavar: "NAME" })),
  port: option("-p", "--port", integer({ min: 1, max: 0xffff })),
  host: option("-h", "--host", string()),
  verbose: option("-v", "--verbose"),
});

type ServerConfig = InferValue<typeof serverConfig>;

// Type automatically inferred as above.
```

> [!TIP] `object()` matches its fields by parser priority, not declaration order. If one parser must consume input before another becomes active, use [`seq()`](#seq-parser). For example, a wrapper command can require a program name before forwarding the remaining arguments with `passThrough()`.

### Labeled objects

You can provide a label for documentation and error reporting purposes. This label appears in help text to group related options:

```ts
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { choice, integer, string } from "@optique/core/valueparser";
const networkOptions = object("Network Configuration", {
  host: option("--host", string()),
  port: option("--port", integer()),
  ssl: option("--ssl"),
});

const loggingOptions = object("Logging Options", {
  logLevel: option("--log-level", choice(["debug", "info", "warn", "error"])),
  logFile: optional(option("--log-file", string())),
});
```

### Parser priority

The `object()` parser uses the highest priority among its constituent parsers. This ensures that higher-priority parsers (like commands) within the object are tried before lower-priority parsers in other parts of the CLI structure.

## `tuple()` parser

The `tuple()` parser combines multiple parsers into a sequential parser that produces a tuple (ordered heterogenous array) of results. Unlike `object()` which uses named fields, `tuple()` preserves the order and positional nature of its components.

```ts
import { tuple } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

const connectionTuple = tuple([
  option("--host", string()),
  option("--port", integer()),
  argument(string({ metavar: "DATABASE" })),
] as const);

type Connection = InferValue<typeof connectionTuple>;

// Type automatically inferred as above.
```

### Sequential parsing

The `tuple()` parser processes its component parsers in priority order (not array order), which means parsers with higher priority are tried first regardless of their position in the tuple:

```ts
import { tuple } from "@optique/core/constructs";
import { argument, command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
// Even though argument is last in the array, it might be parsed first
// depending on the current parsing context and available input
const mixedTuple = tuple([
  option("-v", "--verbose"), // Priority 10
  command("start", argument(string())), // Priority 15 - tried first
  argument(string()), // Priority 5
] as const);
```

### Labeled tuples

Like `object()`, `tuple()` supports labels for documentation:

```ts
import { tuple } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { float, string } from "@optique/core/valueparser";
const coordinates = tuple("Location", [
  option("--lat", float({ metavar: "LATITUDE" })),
  option("--lon", float({ metavar: "LONGITUDE" })),
  optional(option("--alt", float({ metavar: "ALTITUDE" }))),
] as const);

type Coordinate = InferValue<typeof coordinates>;

// Type automatically inferred as above.
```

### Usage patterns

Tuples are useful when you need:

- Ordered results where position matters
- Integration with APIs that expect arrays
- Processing of homogeneous but positionally significant data

```ts
import { tuple } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { argument } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";
const rangeParser = tuple([
  argument(integer({ metavar: "START" })),
  argument(integer({ metavar: "END" })),
]);

// Usage: myapp 10 20
// Result: [10, 20]

const config = parse(rangeParser, ["10", "20"]);
if (config.success) {
  const [start, end] = config.value;
  console.log(`Processing range ${start} to ${end}.`);
}
```

## `seq()` parser

The `seq()` parser combines multiple parsers into an ordered parser that produces a tuple of results. Unlike [`tuple()`](#tuple-parser), which lets child parsers compete by priority, `seq()` keeps a cursor and applies child parsers in declaration order.

This is useful when the grammar itself is ordered, especially when an optional positional value appears before a later command:

```ts
import { object, or, seq } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = seq(
  optional(argument(string({ metavar: "PROFILE" }))),
  or(
    command(
      "build",
      object({
        action: constant("build"),
        target: argument(string({ metavar: "TARGET" })),
      }),
    ),
    command(
      "deploy",
      object({
        action: constant("deploy"),
        environment: argument(string({ metavar: "ENV" })),
        force: option("--force"),
      }),
    ),
  ),
);

type Parsed = InferValue<typeof parser>;

// Type automatically inferred as above.
```

With this parser, both of these forms are valid:

```bash
tool build app
tool staging deploy production --force
```

The first command leaves the optional profile as `undefined`; the second command sets it to `"staging"`. When the current child parser can finish without consuming more input, `seq()` can advance to a later command name.

### Ordered usage output

Because `seq()` preserves declaration order, generated usage follows the grammar you wrote instead of priority order:

```ts
import { object, or, seq } from "@optique/core/constructs";
import { formatUsage } from "@optique/core/usage";
import { argument, command, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const copyParser = seq(
  argument(string({ metavar: "SOURCE" })),
  or(command("local", object({})), command("remote", object({}))),
  option("--force"),
);

const usage = formatUsage("copy", copyParser.usage);

// "copy SOURCE (local | remote) [--force]"
```

### Duplicate options

`seq()` rejects duplicate option names only when the same option can be active at the same cursor position. Duplicate options separated by a required sequential boundary are allowed, but ambiguous duplicates can be enabled explicitly with `{ allowDuplicates: true }`.

### No backtracking

`seq()` does not backtrack after a later parser succeeds. It can skip fixed optional parsers before a later command name, but ambiguous variadic positionals still need an explicit grammar boundary such as a command name, an option, or `--`.

## `or()` parser

The `or()` parser creates mutually exclusive alternatives, trying each alternative in order until one succeeds. This is fundamental for building CLIs with different modes of operation, subcommands, or mutually exclusive option sets.

> [!NOTE] `or()` can use a definitive non-consuming branch as a fallback. For example, `or(constant("fallback"), option("-o", string()))` succeeds on empty input and still prefers the consuming branch when `-o` is present. Wrap the whole parser with [`optional()`](#optional-parser) when you want “no selection” to produce `undefined` instead of an explicit fallback value.

> [!IMPORTANT] TypeScript overload inference for `or()` supports up to 15 parser arguments. When you need 16 or more branches, split them into nested groups so each `or()` call stays at 15 or fewer arguments.
>
> ```ts
> import { or } from "@optique/core/constructs";
> import { command, constant } from "@optique/core/primitives";
> const commandGroupA = or(
>   command("a1", constant("a1")),
>   command("a2", constant("a2")),
>   command("a3", constant("a3")),
>   command("a4", constant("a4")),
>   command("a5", constant("a5")),
>   command("a6", constant("a6")),
>   command("a7", constant("a7")),
>   command("a8", constant("a8")),
> );
>
> const commandGroupB = or(
>   command("b1", constant("b1")),
>   command("b2", constant("b2")),
>   command("b3", constant("b3")),
>   command("b4", constant("b4")),
>   command("b5", constant("b5")),
>   command("b6", constant("b6")),
>   command("b7", constant("b7")),
>   command("b8", constant("b8")),
> );
>
> const parser = or(commandGroupA, commandGroupB);
> ```

```ts
import { object, or } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { command, constant, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

const parser = or(
  // Server mode
  object({
    mode: constant("server"),
    port: option("-p", "--port", integer()),
    host: option("-h", "--host", string()),
  }),

  // Client mode
  object({
    mode: constant("client"),
    connect: option("-c", "--connect", string()),
    timeout: option("-t", "--timeout", integer()),
  }),
);

type Result = InferValue<typeof parser>;

// Type automatically inferred as discriminated union.
```

### Discriminated unions

The `or()` parser creates TypeScript discriminated unions when used with `constant()` parsers. This enables type-safe pattern matching:

```ts
import { object, or } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { command, constant, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

const parser = or(
  // Server mode
  object({
    mode: constant("server"),
    port: option("-p", "--port", integer()),
    host: option("-h", "--host", string()),
  }),

  // Client mode
  object({
    mode: constant("client"),
    connect: option("-c", "--connect", string()),
    timeout: option("-t", "--timeout", integer()),
  }),
);
const config = parse(parser, ["-p", "8080", "-h", "localhost"]);

if (config.success) {
  switch (config.value.mode) {
    case "server":
      // TypeScript knows this is server config
      console.log(`Server running on ${config.value.host}:${config.value.port}.`);
      break;
    case "client":
      // TypeScript knows this is client config
      console.log(`Connecting to ${config.value.connect} with timeout ${config.value.timeout}.`);
      break;
  }
}
```

### Command alternatives

The most common use of `or()` is for subcommand dispatch:

```ts
import { object, or } from "@optique/core/constructs";
import { multiple, optional, withDefault } from "@optique/core/modifiers";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const gitLike = or(
  command(
    "add",
    object({
      type: constant("add"),
      files: multiple(argument(string())),
      all: optional(option("-A", "--all")),
    }),
  ),

  command(
    "commit",
    object({
      type: constant("commit"),
      message: option("-m", "--message", string()),
      amend: optional(option("--amend")),
    }),
  ),

  command(
    "push",
    object({
      type: constant("push"),
      remote: withDefault(option("-r", "--remote", string()), "origin"),
      force: optional(option("-f", "--force")),
    }),
  ),
);

// Usage examples:
// myapp add file1.txt file2.txt --all
// myapp commit -m "Fix parser bug" --amend
// myapp push --remote upstream --force
```

When a CLI needs flags that apply to every subcommand, combine `or()` with [`merge()`](#merge-parser) to lift those options out of each branch. See the [_Shared options across subcommands_](#shared-options-across-subcommands) recipe for a worked example.

### Alternative parsing strategies

You can also use `or()` for different parsing approaches of the same logical concept:

```ts
import { object, or } from "@optique/core/constructs";
import { constant, option } from "@optique/core/primitives";
import { integer, string, url } from "@optique/core/valueparser";
const flexibleConfig = or(
  // Configuration via individual options
  object({
    source: constant("options"),
    host: option("--host", string()),
    port: option("--port", integer()),
    ssl: option("--ssl"),
  }),

  // Configuration via config file
  object({
    source: constant("file"),
    configFile: option("-c", "--config", string()),
  }),

  // Configuration via URL
  object({
    source: constant("url"),
    connectionString: option("--url", url()),
  }),
);
```

### Optional alternatives with `optional(or(...))`

When you want to allow _none_ of the alternatives to be provided, wrap the `or()` with [`optional()`](#optional-parser). This is useful when you have mutually exclusive options that are all optional:

```ts
import { or } from "@optique/core/constructs";
import { map, optional } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { flag } from "@optique/core/primitives";

// Without optional(): at least one flag MUST be provided
const requiredChoice = or(
  map(flag("--verbose", "-v"), () => "verbose" as const),
  map(flag("--quiet", "-q"), () => "quiet" as const),
);

// With optional(): none of the flags need to be provided
const optionalChoice = optional(
  or(
    map(flag("--verbose", "-v"), () => "verbose" as const),
    map(flag("--quiet", "-q"), () => "quiet" as const),
  ),
);

// No arguments: requiredChoice fails, optionalChoice succeeds
const result1 = parse(requiredChoice, []);
console.log(result1.success); // false - "No matching option found"

const result2 = parse(optionalChoice, []);
console.log(result2.success); // true
if (result2.success) {
  console.log(result2.value); // undefined
}

// With --verbose: both succeed
const result3 = parse(optionalChoice, ["--verbose"]);
if (result3.success) {
  console.log(result3.value); // "verbose"
}
```

This pattern is common when implementing verbosity levels or output format selection where a default behavior should apply when no explicit choice is made. You can combine it with [`withDefault()`](#withdefault-parser) to provide a fallback value instead of `undefined`:

```ts
import { or } from "@optique/core/constructs";
import { map, withDefault } from "@optique/core/modifiers";
import { flag } from "@optique/core/primitives";
const verbosityLevel = withDefault(
  or(
    map(flag("--verbose", "-v"), () => "verbose" as const),
    map(flag("--quiet", "-q"), () => "quiet" as const),
  ),
  "normal" as const, // Default when neither flag is provided
);

// No flags → "normal"
// --verbose → "verbose"
// --quiet → "quiet"
```

### Error message customization

_This feature is available since Optique 0.9.0._

The `or()` parser generates contextual error messages by analyzing what types of inputs are expected (options, commands, or arguments). You can customize these messages using the `errors.noMatch` option, which supports both static messages and dynamic functions for advanced use cases like internationalization:

Initial mismatch messages in `or()`, `longestMatch()`, `object()`, and related constructs are built when their failure is selected or its `error` property is read. Their error callbacks may still run in other paths, such as completion probes, so callback counts and invocation timing are not fixed. Use callbacks to format messages without side effects.

```ts
import { message, or } from "@optique/core";
import { command, constant } from "@optique/core/primitives";
// Static custom error message
const parser1 = or(command("add", constant("add")), command("remove", constant("remove")), {
  errors: {
    noMatch: message`Invalid command. Please use 'add' or 'remove'.`,
  },
});

// Dynamic error message for internationalization
const parser2 = or(command("add", constant("add")), command("remove", constant("remove")), {
  errors: {
    noMatch: ({ hasOptions, hasCommands, hasArguments }) => {
      if (hasCommands && !hasOptions && !hasArguments) {
        return message`일치하는 명령을 찾을 수 없습니다.`; // Korean
      }
      return message`잘못된 입력입니다.`;
    },
  },
});
```

The function form receives a `NoMatchContext` object with three boolean flags:

- `hasOptions`: Whether any parsers expect options
- `hasCommands`: Whether any parsers expect commands
- `hasArguments`: Whether any parsers expect arguments

This enables precise, context-aware error messages. For example, if all parsers expect only commands, you can show “No matching command found” instead of the generic “No matching option or command found.”

**Default behavior** (when no custom error is provided):

| Context                         | Default error message                             |
| ------------------------------- | ------------------------------------------------- |
| Only arguments expected         | `Missing required argument.`                      |
| Only commands expected          | `No matching command found.`                      |
| Only options expected           | `No matching option found.`                       |
| Commands and options expected   | `No matching option or command found.`            |
| Arguments and options expected  | `No matching option or argument found.`           |
| Arguments and commands expected | `No matching command or argument found.`          |
| All three types expected        | `No matching option, command, or argument found.` |

The default messages automatically adapt to your parser structure, but you can override them for custom formatting or localization needs.

### Zero-consumed fallback branches

When all input has been consumed and no branch matched, `or()` can fall back to a branch that succeeds without consuming any input, such as `constant()`. A branch qualifies as a fallback candidate only when _all_ of the following hold:

- The result is not `provisional` (tentative zero-consumed matches from nested constructs like `conditional()` are excluded).
- The branch has no `leadingNames` and does not accept arbitrary tokens—i.e., it can _never_ match an input token.
- Exactly one branch qualifies (ambiguous fallbacks are rejected).
- No other branch consumed tokens before failing.
- The input buffer is empty.

In practice, this means:

- Annotation-backed parsers like `bindEnv(option(...))` or `bindConfig(option(...))` are _not_ eligible, because they inherit `leadingNames` from the inner option.
- Positional parsers like `argument(...)` are _not_ eligible either, because they accept arbitrary tokens even though they have no `leadingNames`.

To provide a fallback value for an env/config-backed option, use the parser's own default mechanism instead of wrapping it in `or()`:

```ts
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
declare function bindEnv(p: any, o: any): any;
declare const envContext: any;
// Instead of or(bindEnv(option(...)), constant("fallback")):
bindEnv(option("--mode", string()), {
  context: envContext,
  key: "APP_MODE",
  parser: string(),
  default: "fallback", // built-in fallback
});
```

### Fallback branches in usage output

_This behavior is available since Optique 1.4.0._

Usage output follows the same rule. When Optique can tell from the parsers themselves whether `or()` picks a branch for an empty argument list, help text and man page synopses draw the whole group as optional or required to match:

```ts
import { or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, constant, option } from "@optique/core/primitives";
import { formatUsage } from "@optique/core/usage";
import { string } from "@optique/core/valueparser";
// Two branches succeed without input, so the choice is ambiguous and an
// empty argument list fails:
formatUsage(
  "app",
  or(
    optional(argument(string({ metavar: "FILE" }))),
    optional(argument(string({ metavar: "DIR" }))),
  ).usage,
);
// "app (FILE | DIR)"

// constant() is the only fallback, so FILE may be omitted:
formatUsage("app", or(constant("default"), argument(string({ metavar: "FILE" }))).usage);
// "app [FILE]"

// The optional option has a leading name, so it is not a fallback:
formatUsage(
  "app",
  or(optional(option("--name", string())), argument(string({ metavar: "FILE" }))).usage,
);
// "app (--name STRING | FILE)"
```

The same applies to `longestMatch()` and to `multiple()`, which is drawn as `FILE...` or `[FILE...]` depending on whether it can finish without input.

A few cases keep the notation the parsers declare. Custom parsers without [declared empty-input behavior](#declaring-empty-input-behavior) remain unknown. Parsers bound to an outside source, such as `bindEnv()` or `bindConfig()`, declare their known parse step but leave completion unknown when it depends on runtime data. An alternative made of several optional terms means “at least one of them,” which synopsis notation cannot say without listing combinations, so it stays as written. Hidden terms are left out of the judgment as well: a group whose only required parts are hidden looks the way its visible terms read. Each group is also judged on its own, so a group can read as optional even when an enclosing `object()` still needs input; see the `acceptsEmpty` field of `UsageTerm` for details.

## `merge()` parser

The `merge()` parser combines multiple object-generating parsers into a single unified parser, enabling modular CLI design through reusable option groups. While originally designed for `object()` parsers, it now accepts any parser that produces object-like values, including `withDefault()`, `map()`, and other transformative parsers. This is essential for building maintainable applications where related options can be shared across different commands or modes.

A common composition is `merge(globals, or(...))`: define shared options as a standalone `object()` and merge them alongside the subcommand dispatcher. See [_Shared options across subcommands_](#shared-options-across-subcommands) in the cookbook for a worked example.

> [!IMPORTANT] TypeScript overload inference for `merge()` supports up to 15 parser arguments. Calls beyond 15 now fail at compile time with an actionable message. For 16+ parsers, split into nested groups so each `merge()` call stays at 15 or fewer arguments.

```ts
import { merge, object, or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { constant, option } from "@optique/core/primitives";
import { string, integer, choice } from "@optique/core/valueparser";

// Define reusable option groups
const networkOptions = object("Network", {
  host: option("--host", string()),
  port: option("--port", integer({ min: 1, max: 0xffff })),
});

const authOptions = object("Authentication", {
  username: option("-u", "--user", string()),
  password: optional(option("-p", "--pass", string())),
  token: optional(option("-t", "--token", string())),
});

const loggingOptions = object("Logging", {
  logLevel: option("--log-level", choice(["debug", "info", "warn", "error"])),
  logFile: optional(option("--log-file", string())),
});

// Combine groups for different application modes
const devMode = merge(object({ mode: constant("development") }), networkOptions, loggingOptions);

const prodMode = merge(
  object({ mode: constant("production") }),
  networkOptions,
  authOptions,
  loggingOptions,
  object("Production", {
    workers: option("-w", "--workers", integer({ min: 1 })),
    configFile: option("-c", "--config", string()),
  }),
);

const applicationConfig = or(devMode, prodMode);
```

### Labeled merge groups

_This feature is available since Optique 0.4.0._

Like `object()`, the `merge()` parser can accept an optional label as its first parameter. This label appears in help text to organize the combined options into a logical group, making documentation clearer when merging parsers that don't already have their own labels:

```ts
import { merge, object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string, integer, choice } from "@optique/core/valueparser";

// Define simple option groups without labels
const connectionOptions = object({
  host: option("--host", string()),
  port: option("--port", integer()),
});

const performanceOptions = object({
  workers: option("-w", "--workers", integer({ min: 1 })),
  timeout: option("-t", "--timeout", integer()),
  cache: option("--cache", choice(["none", "memory", "disk"])),
});

// Combine with a label for organized help text
const serverConfig = merge(
  "Server Configuration", // Label for the merged group
  connectionOptions,
  performanceOptions,
);

// The label "Server Configuration" will appear in help text,
// grouping all options from both parsers under this section
```

This is particularly useful when combining parsers from different modules or when the constituent parsers don't have their own labels. It ensures that the merged options appear as a cohesive group in help documentation rather than scattered individual options.

### Advanced parser combinations

_This feature is available since Optique 0.3.0._

The `merge()` parser can now combine various types of object-generating parsers, not just `object()` parsers. This enables sophisticated patterns like dependent options and conditional configurations:

```ts
import { merge, object } from "@optique/core/constructs";
import { map, withDefault } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { flag, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { run } from "@optique/run";

// Dependent options pattern: options that are only available when a flag is set
const dependentOptions = withDefault(
  object({
    feature: flag("-f", "--feature"),
    config: option("-c", "--config", string()),
    level: option("-l", "--level", integer()),
  }),
  { feature: false as const } as const,
);

// Transform parser results
const transformedConfig = map(
  object({
    host: option("--host", string()),
    port: option("--port", integer()),
  }),
  ({ host, port }) => ({ endpoint: `${host}:${port}` }),
);

// Combine different parser types
const advancedParser = merge(
  dependentOptions, // withDefault() parser
  transformedConfig, // map() result
  object({
    // traditional object() parser
    verbose: option("-v", "--verbose"),
  }),
);

type Result = InferValue<typeof advancedParser>;

const result: Result = run(advancedParser);
```

### Dependent options pattern

A common use case is creating options that are only relevant when certain conditions are met:

```ts
import { merge, object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { flag, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
const serverMode = withDefault(
  object({
    server: flag("-s", "--server"),
    port: option("-p", "--port", integer()),
    host: option("-h", "--host", string()),
    workers: option("-w", "--workers", integer()),
  }),
  { server: false as const } as const,
);

const globalOptions = object({
  verbose: option("-v", "--verbose"),
  config: option("-c", "--config", string()),
});

const appConfig = merge(serverMode, globalOptions);

// Usage examples:
// myapp -v -c config.json              → server mode disabled
// myapp -s -p 8080 -h localhost -v     → server mode with port and host
// myapp -s -p 3000 -w 4 -c prod.json   → full server configuration
```

### Type inference and merging

The `merge()` parser intelligently combines the types of all merged parsers, regardless of their original parser type:

```ts
import { merge, object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";
const basicOptions = object({
  verbose: option("-v", "--verbose"),
  quiet: option("-q", "--quiet"),
});

const advancedOptions = object({
  timeout: option("--timeout", integer()),
  retries: option("--retries", integer()),
});

const allOptions = merge(basicOptions, advancedOptions);

type Options = InferValue<typeof allOptions>;

// Type automatically inferred as above.
```

When combining different parser types, the merge result maintains full type safety while accounting for the unique characteristics of each parser:

```ts
import { merge, object } from "@optique/core/constructs";
import { map, withDefault } from "@optique/core/modifiers";
import type { InferValue } from "@optique/core/parser";
import { flag, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
const conditionalFeatures = withDefault(
  object({
    experimental: flag("--experimental"),
    debugLevel: option("--debug-level", integer()),
  }),
  { experimental: false as const } as const,
);

const transformedSettings = map(
  object({
    theme: option("--theme", string()),
    lang: option("--language", string()),
  }),
  ({ theme, lang }) => ({
    locale: `${lang}_${theme.toUpperCase()}`,
    settings: { theme, lang },
  }),
);

const complexConfig = merge(
  conditionalFeatures,
  transformedSettings,
  object({
    version: option("--version", string()),
  }),
);

type ComplexConfig = InferValue<typeof complexConfig>;

// Type automatically inferred with conditional fields and transformations.
```

### Optional parser groups

_This feature is available since Optique 0.9.0._

The `merge()` parser supports `optional()` wrappers around object-generating parsers. This allows you to define groups of mutually exclusive options that may or may not be provided:

```ts
import { merge, object, or } from "@optique/core/constructs";
import { map, multiple, optional } from "@optique/core/modifiers";
import { argument, flag } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

// Mutually exclusive verbosity flags wrapped in optional()
const verbosityOptions = optional(
  or(
    object({
      verbosity: optional(map(multiple(flag("--verbose", "-v")), (v) => v.length)),
    }),
    object({
      verbosity: optional(map(flag("--quiet", "-q"), () => 0)),
    }),
  ),
);

// Combine with required positional argument
const parser = merge(verbosityOptions, object({ file: argument(string()) }));

// Usage examples:
// myapp file.txt              → { file: "file.txt" }
// myapp --verbose file.txt    → { verbosity: 1, file: "file.txt" }
// myapp -v -v -v file.txt     → { verbosity: 3, file: "file.txt" }
// myapp --quiet file.txt      → { verbosity: 0, file: "file.txt" }
```

When using `optional()` in `merge()`:

- If the inner parser matches, its result is merged into the final object
- If the inner parser doesn't match (no input consumed), parsing continues with the next parser in the merge
- The state from matched parsers is preserved across parse iterations

The same behavior applies to `withDefault()`, which provides a fallback value when the inner parser doesn't match.

This pattern is particularly useful when you have optional feature groups that should not interfere with other required arguments:

```ts
import { merge, object, or } from "@optique/core/constructs";
import { map, optional } from "@optique/core/modifiers";
import { argument, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

// Optional output format selection
const outputOptions = optional(
  or(
    object({
      format: map(option("--json", string()), () => "json" as const),
      pretty: constant(undefined),
    }),
    object({
      format: constant("text" as const),
      pretty: option("--pretty"),
    }),
  ),
);

// Main command structure
const command = merge(
  outputOptions,
  object({
    input: argument(string({ metavar: "FILE" })),
  }),
);

// Usage:
// myapp data.txt                → { input: "data.txt" }
// myapp --json schema data.txt  → { format: "json", input: "data.txt" }
// myapp --pretty data.txt       → { format: "text", pretty: true, input: "data.txt" }
```

## `concat()` parser

_This API is available since Optique 0.2.0._

The `concat()` parser combines multiple `tuple()` parsers into a single unified parser, enabling modular tuple design through reusable tuple groups. This is the tuple equivalent of `merge()` for objects, providing compositional flexibility for sequential, positional argument structures.

> [!IMPORTANT] TypeScript overload inference for `concat()` supports up to 15 parser arguments. Calls beyond 15 now fail at compile time with an actionable message. For 16+ parsers, split into nested groups so each `concat()` call stays at 15 or fewer arguments.

```ts
import { concat, tuple } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

// Define reusable tuple groups
const basicFlags = tuple([option("-v", "--verbose"), option("-q", "--quiet")] as const);

const serverConfig = tuple([
  option("-p", "--port", integer({ min: 1, max: 0xffff })),
  option("-h", "--host", string()),
] as const);

const logConfig = tuple([option("--log-level", string()), option("--log-file", string())] as const);

// Combine tuples for different application modes
const webServer = concat(basicFlags, serverConfig);
const fullServer = concat(basicFlags, serverConfig, logConfig);

const result = parse(fullServer, [
  "-v",
  "-p",
  "8080",
  "-h",
  "localhost",
  "--log-level",
  "info",
  "--log-file",
  "app.log",
]);

if (result.success) {
  const [verbose, quiet, port, host, logLevel, logFile] = result.value;
  console.log(`Server: ${host}:${port}, verbose: ${verbose}.`);
  console.log(`Logging: ${logLevel} to ${logFile}.`);
}
```

### Type concatenation

The `concat()` parser intelligently flattens the types of all concatenated tuple parsers into a single tuple type:

```ts
import { concat, tuple } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
const userInfo = tuple([
  option("-n", "--name", string()),
  option("-a", "--age", integer()),
] as const);

const preferences = tuple([option("-t", "--theme", string()), option("-v", "--verbose")] as const);

const combined = concat(userInfo, preferences);

type CombinedType = InferValue<typeof combined>;

// Type automatically inferred as above.
```

### Usage patterns

Concatenation is useful when you need:

- Modular tuple construction from reusable components
- Sequential argument processing with clear grouping
- Building complex CLIs from simpler tuple building blocks
- Maintaining positional semantics across grouped options

```ts
import { concat, tuple } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { argument, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
// Build authentication tuple
const authTuple = tuple([
  option("-u", "--user", string()),
  option("-p", "--pass", string()),
] as const);

// Build connection tuple
const connectionTuple = tuple([
  option("--host", string()),
  option("--port", integer()),
  option("--ssl"),
] as const);

// Build command arguments tuple
const commandTuple = tuple([
  argument(string()), // command name
  argument(string()), // target file
] as const);

// Combine all for a database client
const dbClient = concat(authTuple, connectionTuple, commandTuple);

// Usage: myapp -u admin -p secret --host db.example.com --port 5432 --ssl backup users.sql
const config = parse(dbClient, [
  "-u",
  "admin",
  "-p",
  "secret",
  "--host",
  "db.example.com",
  "--port",
  "5432",
  "--ssl",
  "backup",
  "users.sql",
]);

if (config.success) {
  const [user, pass, host, port, ssl, command, file] = config.value;
  console.log(`Connecting as ${user} to ${host}:${port}.`);
  console.log(`Running ${command} on ${file}.`);
}
```

### Relationship to `merge()`

While `merge()` combines object parsers by merging their properties, `concat()` combines tuple parsers by flattening their positional elements:

| Combinator | Input parsers      | Result type                       |
| ---------- | ------------------ | --------------------------------- |
| `merge()`  | `object()` parsers | Merged object with all properties |
| `concat()` | `tuple()` parsers  | Flattened tuple with all elements |

Both provide compositional design patterns but serve different structural needs in CLI applications.

## `longestMatch()` parser

_This API is available since Optique 0.3.0._

The `longestMatch()` parser combines multiple mutually exclusive parsers by selecting the parser that consumes the most input tokens. Unlike `or()` which returns the first successful match, `longestMatch()` tries all parsers and selects the one with the longest match. This enables context-aware parsing where more specific patterns take precedence over general ones.

> [!IMPORTANT] TypeScript overload inference for `longestMatch()` supports up to 15 parser arguments. Calls beyond 15 now fail at compile time with an actionable message. For 16+ parsers, split into nested groups so each `longestMatch()` call stays at 15 or fewer arguments.

```ts
import { longestMatch, object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { argument, constant, flag } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const globalHelp = object({
  type: constant("global"),
  help: flag("--help"),
});

const contextualHelp = object({
  type: constant("contextual"),
  command: argument(string({ metavar: "COMMAND" })),
  help: flag("--help"),
});

const parser = longestMatch(globalHelp, contextualHelp);

type Result = InferValue<typeof parser>;

// Usage examples:
// myapp --help              → globalHelp (1 token: --help)
// myapp list --help         → contextualHelp (2 tokens: list --help)
```

### Longest match selection

The key behavior of `longestMatch()` is selecting the parser that consumes the most tokens from the input:

```ts
import { longestMatch, object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { argument, constant, flag } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const shortPattern = object({
  type: constant("short"),
  help: flag("--help"),
});

const longPattern = object({
  type: constant("long"),
  command: argument(string()),
  help: flag("--help"),
});

const parser = longestMatch(shortPattern, longPattern);

// Short pattern matches: consumes 1 token (--help)
const shortResult = parse(parser, ["--help"]);
if (shortResult.success) {
  console.log(shortResult.value.type); // "short"
}

// Long pattern matches: consumes 2 tokens (list --help)
const longResult = parse(parser, ["list", "--help"]);
if (longResult.success) {
  console.log(longResult.value.type); // "long"
}
```

### Context-aware help systems

The most common use case for `longestMatch()` is implementing context-aware help systems where `command --help` shows help for that specific command:

```ts
import { longestMatch, object, or } from "@optique/core/constructs";
import { multiple, optional } from "@optique/core/modifiers";
import { argument, command, constant, flag, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
// Define your application commands
const addCommand = command(
  "add",
  object({
    action: constant("add"),
    key: argument(string({ metavar: "KEY" })),
    value: argument(string({ metavar: "VALUE" })),
  }),
);

const listCommand = command(
  "list",
  object({
    action: constant("list"),
    pattern: optional(option("-p", "--pattern", string({ metavar: "PATTERN" }))),
  }),
);

// Normal command parsing
const normalParser = object({
  help: constant(false),
  result: or(addCommand, listCommand),
});

// Context-aware help parsing
const contextualHelpParser = object({
  help: constant(true),
  commands: multiple(argument(string({ metavar: "COMMAND" }))),
  flag: flag("--help"),
});

// Combine with longestMatch for intelligent help selection
const parser = longestMatch(normalParser, contextualHelpParser);

// Normal usage works as expected:
// myapp add key1 value1     → normalParser (3 tokens)
// myapp list -p "*.txt"     → normalParser (3 tokens)

// Context-aware help automatically activates:
// myapp list --help         → contextualHelpParser (2 tokens: ["list"])
// myapp add --help          → contextualHelpParser (2 tokens: ["add"])
```

### Type inference and unions

Like `or()`, `longestMatch()` creates discriminated union types when used with parsers that produce different shaped objects:

```ts
import { longestMatch, object } from "@optique/core/constructs";
import { type InferValue, parse } from "@optique/core/parser";
import { constant, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
const stringMode = object({
  mode: constant("string" as const),
  value: option("-s", "--string", string()),
});

const numberMode = object({
  mode: constant("number" as const),
  value: option("-n", "--number", integer()),
});

const parser = longestMatch(stringMode, numberMode);

type Config = InferValue<typeof parser>;

// Type-safe pattern matching
const result = parse(parser, ["-s", "hello"]);
if (result.success) {
  switch (result.value.mode) {
    case "string":
      // TypeScript knows this is string config
      console.log(`String value: ${result.value.value}.`);
      break;
    case "number":
      // TypeScript knows this is number config
      console.log(`Number value: ${result.value.value}.`);
      break;
  }
}
```

### Allowed duplicates in `longestMatch()`

Like `or()`, `longestMatch()` allows duplicate option names across branches. This is intentional: the branches are still mutually exclusive, and only the selected branch contributes to the final result.

When multiple branches share the same option names, `longestMatch()` selects the branch that consumes the most input tokens. If two branches consume the same number of tokens, the first matching branch wins.

```ts
import { longestMatch, object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const parser = longestMatch(
  object({
    mode: constant("basic" as const),
    format: option("--format", string()),
  }),
  object({
    mode: constant("advanced" as const),
    format: option("--format", string()),
    profile: option("--profile", string()),
  }),
);

const result = parse(parser, ["--format", "json", "--profile", "prod"]);

// Chooses the second branch because it consumes more tokens.
// If both branches consumed the same number of tokens,
// the first matching branch would win.
```

### Usage patterns and best practices

Use `longestMatch()` when you need:

- _Context-aware behavior_: Different parsing based on how much input is consumed
- _Precedence by specificity_: More specific patterns should win over general ones
- _Greedy matching_: Always prefer the parser that consumes the most tokens
- _Help system integration_: Context-sensitive help that shows relevant information

```ts
import { longestMatch, object, or } from "@optique/core/constructs";
import { multiple, optional } from "@optique/core/modifiers";
import { argument, command, constant, flag, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
// Example: Git-like CLI with context-aware help
const gitAdd = command(
  "add",
  object({
    action: constant("add"),
    files: multiple(argument(string())),
    all: optional(option("-A", "--all")),
  }),
);

const gitCommit = command(
  "commit",
  object({
    action: constant("commit"),
    message: option("-m", "--message", string()),
  }),
);

const normalCommands = object({
  help: constant(false),
  command: or(gitAdd, gitCommit),
});

const helpParser = object({
  help: constant(true),
  commands: multiple(argument(string())),
  helpFlag: flag("--help"),
});

const cli = longestMatch(normalCommands, helpParser);

// Usage patterns:
// git add file.txt --all      → normalCommands (gitAdd)
// git commit -m "message"     → normalCommands (gitCommit)
// git add --help              → helpParser (commands: ["add"])
// git commit --help           → helpParser (commands: ["commit"])
// git --help                  → helpParser (commands: [])
```

### Relationship to other combinators

| Combinator       | Selection strategy     | Use case                         |
| ---------------- | ---------------------- | -------------------------------- |
| `or()`           | First successful match | Mutually exclusive alternatives  |
| `longestMatch()` | Most tokens consumed   | Context-aware and greedy parsing |
| `merge()`        | Combines all parsers   | Composing complementary parsers  |

The `longestMatch()` combinator bridges the gap between simple alternatives (`or()`) and complex composition (`merge()`) by providing intelligent selection based on input consumption.

## `conditional()` parser

_This API is available since Optique 0.8.0._

The `conditional()` parser creates a discriminated union based on a discriminator option value. This enables context-dependent parsing where certain options are only valid when a specific discriminator value is selected.

```ts
import { conditional, object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";

const parser = conditional(option("--reporter", choice(["console", "junit", "html"])), {
  console: object({}),
  junit: object({ outputFile: option("--output-file", string()) }),
  html: object({ outputFile: option("--output-file", string()) }),
});

type Result = InferValue<typeof parser>;

// Type automatically inferred as discriminated tuple union.
```

### Discriminator-based branching

The key behavior of `conditional()` is selecting the appropriate branch parser based on the discriminator value. The result is a tuple containing the discriminator value and the branch result:

```ts
import { conditional, object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";
const parser = conditional(option("--format", choice(["json", "xml"])), {
  json: object({ pretty: option("--pretty") }),
  xml: object({ indent: option("--indent", string()) }),
});

// When --format json is provided
const jsonResult = parse(parser, ["--format", "json", "--pretty"]);
if (jsonResult.success) {
  const [format, options] = jsonResult.value;
  if (format === "json") {
    // TypeScript knows options is { pretty: boolean }
    console.log(`Format: ${format}, Pretty: ${options.pretty}.`);
  }
}

// When --format xml is provided
const xmlResult = parse(parser, ["--format", "xml", "--indent", "  "]);
if (xmlResult.success) {
  const [format, options] = xmlResult.value;
  if (format === "xml") {
    // TypeScript knows options is { indent: string }
    console.log(`Format: ${format}, Indent: "${options.indent}".`);
  }
}
```

### Default branch

When a default branch is provided, the discriminator becomes optional. If the discriminator is not specified, the default branch is used:

```ts
import { conditional, object } from "@optique/core/constructs";
import type { InferValue } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";
const parser = conditional(
  option("--reporter", choice(["junit", "html"])),
  {
    junit: object({ outputFile: option("--output-file", string()) }),
    html: object({ outputFile: option("--output-file", string()) }),
  },
  object({ format: option("--format", string()) }), // Default branch
);

type Result = InferValue<typeof parser>;
// Default branch result has undefined as discriminator value.
```

When the discriminator is not provided, the result tuple has `undefined` as the first element:

```ts
import { conditional, object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";

const parser = conditional(
  option("--reporter", choice(["junit", "html"])),
  {
    junit: object({ outputFile: option("--output-file", string()) }),
    html: object({ outputFile: option("--output-file", string()) }),
  },
  object({ format: option("--format", string()) }),
);
// Without --reporter, default branch is used
const result = parse(parser, ["--format", "text"]);
if (result.success) {
  const [reporter, options] = result.value;
  if (reporter === undefined) {
    // Default branch - options is { format: string }
    console.log(`Using default format: ${options.format}.`);
  }
}
```

### Required discriminator (no default)

When no default branch is provided, the discriminator is required. If it's missing, an error is returned:

```ts
import { conditional, object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";
const parser = conditional(
  option("--reporter", choice(["junit", "html"])),
  {
    junit: object({ outputFile: option("--output-file", string()) }),
    html: object({ outputFile: option("--output-file", string()) }),
  },
  // No default branch - discriminator is required
);

const result = parse(parser, ["--output-file", "report.xml"]);
// Error: Missing required option --reporter.
```

### Type-safe pattern matching

The `conditional()` parser enables type-safe pattern matching based on the discriminator value:

```ts
import { conditional, object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string, integer } from "@optique/core/valueparser";

const parser = conditional(option("--db", choice(["sqlite", "postgres", "mysql"])), {
  sqlite: object({ file: option("--file", string()) }),
  postgres: object({
    host: option("--host", string()),
    port: option("--port", integer()),
  }),
  mysql: object({
    host: option("--host", string()),
    port: option("--port", integer()),
  }),
});
const result = parse(parser, ["--db", "postgres", "--host", "localhost", "--port", "5432"]);
if (result.success) {
  const [db, config] = result.value;
  if (db === "sqlite") {
    // TypeScript knows config is { file: string }
    console.log(`SQLite database file: ${config.file}.`);
  } else if (db === "postgres") {
    // TypeScript knows config is { host: string, port: number }
    console.log(`PostgreSQL server at ${config.host}:${config.port}.`);
  } else if (db === "mysql") {
    // TypeScript knows config is { host: string, port: number }
    console.log(`MySQL server at ${config.host}:${config.port}.`);
  }
}
```

### Relationship to `or()`

The `conditional()` parser provides a more structured alternative to `or()` for discriminated union patterns:

| Feature          | `or()`                   | `conditional()`                     |
| ---------------- | ------------------------ | ----------------------------------- |
| Discriminator    | Manual with `constant()` | Explicit discriminator option       |
| Branch selection | First matching parser    | Based on discriminator value        |
| Result type      | Union of branch types    | Tuple `[discriminator, branchType]` |
| Default handling | Via parser ordering      | Explicit default branch             |
| Type narrowing   | Via discriminator field  | Via tuple first element             |

Use `conditional()` when you have an explicit discriminator option that determines which set of options is valid. Use `or()` for more general mutually exclusive alternatives.

### Speculative branch parsing

When the discriminator is an async parser that succeeds without consuming input (e.g., `prompt(option(...))` with no CLI input), branch selection is normally deferred to the complete phase. To allow branch-specific tokens to be consumed, `conditional()` speculatively tries all named branches during parse. If exactly one branch can consume tokens, it is tentatively selected and verified against the resolved discriminator during the complete phase.

If the discriminator resolves to a different branch than the one that consumed tokens (contradictory input), the parse fails. When multiple branches can consume the same tokens (ambiguous), speculation is skipped entirely to keep branch selection order-independent.

Speculation works best when named branches have distinct leading options (e.g., `--threads` vs `--timeout`). When a default branch accepts the same tokens as a named branch, or when the parser is nested inside `longestMatch()`, the speculative choice may conflict with the discriminator. To avoid this, ensure named branch options are distinct from the default branch, or wrap the discriminator with `withDefault()` or `bindEnv()` so it can resolve synchronously.

## `group()` parser

_This API is available since Optique 0.4.0._

The `group()` parser is a documentation-only wrapper that applies a group label to any parser for help text organization. This allows you to maintain clean code structure with combinators like `or()`, `flag()`, or `multiple()` while providing well-organized help output through group labeling.

Unlike `merge()` and `object()` which have built-in label support, many parsers don't natively support labeling. The `group()` parser fills this gap by wrapping any parser with a labeled section that appears in help documentation.

```ts
import { group, or } from "@optique/core/constructs";
import { map, multiple } from "@optique/core/modifiers";
import { argument, flag } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

// Group mutually exclusive output format options
const outputFormat = group(
  "Output Format",
  or(
    map(flag("--json"), () => "json" as const),
    map(flag("--yaml"), () => "yaml" as const),
    map(flag("--xml"), () => "xml" as const),
  ),
);

// Group multiple file inputs
const inputFiles = group(
  "Input Files",
  multiple(argument(string({ metavar: "FILE" })), { min: 1 }),
);

// The labels "Output Format" and "Input Files" will appear as
// section headers in help text, organizing related options
```

### Documentation-only wrapper

The `group()` parser has identical parsing behavior to its wrapped parser. All parsing operations, state management, and type information are preserved unchanged:

```ts
import { group, or } from "@optique/core/constructs";
import { map } from "@optique/core/modifiers";
import { type InferValue, parse } from "@optique/core/parser";
import { flag } from "@optique/core/primitives";

const formatParser = or(
  map(flag("--json"), () => "json" as const),
  map(flag("--yaml"), () => "yaml" as const),
);

const groupedParser = group("Format Options", formatParser);

// Type inference is preserved
type FormatType = InferValue<typeof groupedParser>;

// Parsing behavior is identical
const result1 = parse(formatParser, ["--json"]);
const result2 = parse(groupedParser, ["--json"]);

if (result1.success && result2.success) {
  // Both produce the same result
  console.assert(result1.value === result2.value); // "json"
}
```

### Grouping commands

Wrap a command dispatcher in `group()` to give the command list a heading without labeling the selected command's options:

```ts
import { group, object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { optional } from "@optique/core/modifiers";
import { command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const logs = optional(
  option("-L", "--logs", string({ metavar: "DIR" }), {
    description: message`Logs directory`,
  }),
);

const parser = group(
  "Commands",
  or(
    command("list", object({ action: constant("list"), logs }), {
      brief: message`List run directories`,
    }),
    command("rotate", object({ action: constant("rotate"), logs }), {
      brief: message`Rotate run directories`,
    }),
  ),
);
```

The parent help page includes this section:

```text
Commands:
  list                        List run directories
  rotate                      Rotate run directories
```

On the `list` help page, the options appear without the outer heading:

```text
  -L, --logs DIR              Logs directory
```

The outer label also stops applying when the selected command exposes its own nested commands. Explicit groups inside a command keep their own titles.

A labeled `object("Commands", { command: or(...) })` or `merge("Commands", ...)` keeps its label when its children expose the selected command's options. Use `group("Commands", or(...))` when the heading belongs to the command list only. A labeled `object()` or `merge()` used as a command body keeps its heading on that command's own help page too.

For options shared by every command, see [shared options across subcommands](#shared-options-across-subcommands). Grouping the shared options gives them a heading on both the parent and subcommand help pages. For headings only on pages with commands, use the runner's [`helpSections`](#automatic-help-sections) setting instead.

### Realistic usage patterns

The `group()` parser is most useful with parsers that don't have built-in labeling support:

```ts
import { group, or, object } from "@optique/core/constructs";
import { map, multiple, optional, withDefault } from "@optique/core/modifiers";
import { argument, flag, option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
// Logging level selection (mutually exclusive)
const loggingOptions = group(
  "Logging Options",
  or(
    map(flag("--debug"), () => "debug" as const),
    map(flag("--verbose"), () => "verbose" as const),
    map(flag("--quiet"), () => "quiet" as const),
  ),
);

// Multiple input files
const inputSources = group(
  "Input Sources",
  multiple(argument(string({ metavar: "FILE" })), { min: 1 }),
);

// Optional output configuration
const outputConfig = group(
  "Output Configuration",
  optional(option("--output", string({ metavar: "PATH" }))),
);

// Single debug flag
const debugMode = group("Debug Mode", flag("--debug-mode"));

// Default server configuration
const serverSettings = group(
  "Server Configuration",
  withDefault(
    object({
      port: option("--port", integer()),
      host: option("--host", string()),
    }),
    { port: 3000, host: "localhost" },
  ),
);
```

### Help text organization

The primary benefit of `group()` is organizing help output into logical sections:

```text
Usage: myapp (--debug | --verbose | --quiet) [--output PATH] --debug-mode [--port INTEGER --host STRING] FILE...

Logging Options:
  --debug
  --verbose
  --quiet

Output Configuration:
  --output PATH

Debug Mode:
  --debug-mode

Server Configuration:
  --port INTEGER
  --host STRING

Input Sources:
  FILE
```

Without `group()`, these options would appear as a flat list without clear organization, making it harder for users to understand the relationship between related options.

### Nested groups

The `group()` parser supports nesting, allowing you to create hierarchical documentation structures:

```ts
import { group, object } from "@optique/core/constructs";
import { flag, option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";
const debugOptions = object({
  verbose: flag("--verbose"),
  trace: flag("--trace"),
});

const serverOptions = object({
  port: option("--port", integer()),
  workers: option("--workers", integer()),
});

// First level grouping
const innerDebugGroup = group("Debug Options", debugOptions);
const innerServerGroup = group("Server Options", serverOptions);

// Second level grouping
const applicationConfig = group(
  "Application Configuration",
  object({
    debug: innerDebugGroup,
    server: innerServerGroup,
  }),
);

// This creates a nested structure in help documentation
```

### Best practices

Use `group()` when you need:

- _Section organization_: Grouping related options under meaningful headers
- _Parser flexibility_: Labeling parsers that don't have built-in label support
- _Help text clarity_: Making complex CLIs more user-friendly
- _Clean code structure_: Maintaining modular parser composition

```ts
import { group, object, or } from "@optique/core/constructs";
import { map, multiple, withDefault } from "@optique/core/modifiers";
import { argument, flag, option } from "@optique/core/primitives";
import { string, integer, choice } from "@optique/core/valueparser";
// Example: File processing tool with organized help
const processingMode = group(
  "Processing Mode",
  or(
    map(flag("--compress"), () => "compress" as const),
    map(flag("--extract"), () => "extract" as const),
    map(flag("--list"), () => "list" as const),
  ),
);

const compressionSettings = group(
  "Compression Settings",
  object({
    level: withDefault(option("--level", integer({ min: 1, max: 9 })), 6),
    algorithm: withDefault(option("--algorithm", choice(["gzip", "bzip2", "xz"])), "gzip"),
  }),
);

const inputOutput = group(
  "Input/Output",
  object({
    input: multiple(argument(string({ metavar: "INPUT_FILE" })), { min: 1 }),
    output: option("-o", "--output", string({ metavar: "OUTPUT_FILE" })),
  }),
);

// Each group appears as a distinct section in help text,
// making the CLI interface much more approachable
```

## Duplicate option detection

Optique automatically detects and prevents duplicate option names within parser combinators to avoid ambiguous behavior. When the same option name appears in multiple fields or parsers, parser construction throws an error before parsing begins. This check includes `hidden: true` options because hidden options still consume the same command-line syntax.

### Detected duplicates

The `object()`, `tuple()`, and `merge()` combinators validate that option names are unique across their child parsers:

```ts
import { object, option } from "@optique/core";
// ❌ This throws while constructing the parser
const parser = object({
  verbose: option("-v", "--verbose"),
  version: option("-v", "--version"), // Duplicate: -v
});
// Throws DuplicateOptionError because both fields use -v.
```

This applies to nested structures as well:

```ts
import { object, option } from "@optique/core";
// ❌ Nested duplicate detected
const parser = object({
  opts: object({
    verbose: option("-v"),
  }),
  flags: object({
    version: option("-v"), // Duplicate across nested objects
  }),
});
```

Hidden options are checked the same way:

```ts
import { object, option } from "@optique/core";
import { string } from "@optique/core/valueparser";
const parser = object({
  legacy: option("--output", string(), { hidden: true }),
  current: option("--output", string()),
});
// Throws DuplicateOptionError because both fields use --output.
// Hidden options still participate in parsing.
```

### Allowed duplicates in `or()`

The `or()` combinator allows duplicate option names because branches are mutually exclusive—only one branch can match:

```ts
import { or, option } from "@optique/core";
import { parse } from "@optique/core/parser";
// ✅ This is valid - branches are mutually exclusive
const parser = or(option("-v", "--verbose"), option("-v", "--version"));

const result = parse(parser, ["-v"]);
// First matching branch wins
```

### Opting out with `allowDuplicates`

For advanced use cases, you can disable duplicate detection using the `allowDuplicates` option:

```ts
import { object, option } from "@optique/core";
import { parse } from "@optique/core/parser";
const parser = object(
  {
    verbose: option("-v", "--verbose"),
    version: option("-v", "--version"),
  },
  { allowDuplicates: true },
);

const result = parse(parser, ["-v"]);
// Succeeds - first parser wins
```

> [!CAUTION] Using `allowDuplicates` can lead to unpredictable behavior where the first matching parser consumes the option and subsequent parsers receive their default values. Only use this option when you fully understand the implications.

# Inter-option dependencies

_This API is available since Optique 0.10.0._

Sometimes the valid values for one command-line option depend on the value of another option. For example, a `--log-level` option might accept different values depending on whether `--mode` is set to `dev` or `prod`. Optique's dependency system provides type-safe support for these inter-option relationships.

The dependency system works by deferring the final validation of dependent options until all options have been parsed. During parsing, dependent options record their raw input and preliminary result in a shared input trace. After parsing, Optique builds a shared dependency runtime, resolves dependency source values, and replays dependent parsers with the actual dependency values.

## Creating a dependency source

To create a dependency relationship, first wrap an existing value parser with `dependency()` to create a _dependency source_. A dependency source is a value parser that can be referenced by other parsers:

```ts
import { dependency } from "@optique/core/dependency";
import { choice } from "@optique/core/valueparser";

// Create a dependency source from a choice parser
const modeParser = dependency(choice(["dev", "prod"] as const));
```

The `dependency()` function returns a `DependencySource` that behaves exactly like the wrapped parser but can be used to create derived parsers.

## Creating a derived parser

Once you have a dependency source, use its `derive()` method to create a _derived parser_. The derived parser's behavior depends on the source's value:

```ts
import { dependency } from "@optique/core/dependency";
import { choice } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));
// Create a derived parser that depends on the mode
const logLevelParser = modeParser.derive({
  metavar: "LEVEL",
  mode: "sync",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const,
});
```

The `derive()` method takes an options object with four properties:

`metavar` : The metavariable name shown in help text (e.g., `"LEVEL"`).

`mode` : The mode of the parser returned by the factory: `"sync"` or `"async"`. This determines whether the derived parser is synchronous or asynchronous, without calling the factory at construction time.

`factory` : A function that receives the dependency's value and returns a value parser. This function is called during dependency resolution with the actual dependency value.

`defaultValue` : A function that returns the default value to use when the dependency is not provided. This allows the derived parser to work even when the dependency option is omitted.

## Async factory support

The `factory` function can return either a sync or async value parser. When the factory returns an async parser, the resulting derived parser will also be async:

```ts
import type { ValueParser } from "@optique/core/valueparser";
declare function gitRemoteBranch(options: { remote: string }): ValueParser<"async", string>;
import { dependency } from "@optique/core/dependency";
import { string } from "@optique/core/valueparser";

const remoteParser = dependency(string({ metavar: "REMOTE" }));

// Factory returns an async parser - derived parser is also async
const branchParser = remoteParser.derive({
  metavar: "BRANCH",
  mode: "async",
  factory: (remote) => gitRemoteBranch({ remote }),
  defaultValue: () => "origin",
});

// branchParser.mode is "async"
```

For explicit control over the factory mode, use `deriveSync()` or `deriveAsync()` instead of `derive()`:

```ts
import { dependency } from "@optique/core/dependency";
import { choice, string } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));

// Explicitly sync factory
const logLevelParser = modeParser.deriveSync({
  metavar: "LEVEL",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const,
});
```

The mode of the resulting derived parser is determined by combining the source parser's mode and the factory's return mode:

| Source mode | Factory returns | Result mode |
| ----------- | --------------- | ----------- |
| sync        | sync parser     | sync        |
| sync        | async parser    | async       |
| async       | sync parser     | async       |
| async       | async parser    | async       |

## Using dependencies in parsers

Use the dependency source and derived parser as regular value parsers in your option definitions:

```ts
import { dependency } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { parseSync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));

const logLevelParser = modeParser.derive({
  metavar: "LEVEL",
  mode: "sync",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const,
});
const parser = object({
  mode: option("--mode", modeParser),
  logLevel: option("--log-level", logLevelParser),
});

// In dev mode, debug and info are valid
const result1 = parseSync(parser, ["--mode", "dev", "--log-level", "debug"]);
// result1.value = { mode: "dev", logLevel: "debug" }

// In prod mode, only warn and error are valid
const result2 = parseSync(parser, ["--mode", "prod", "--log-level", "warn"]);
// result2.value = { mode: "prod", logLevel: "warn" }
```

This replay happens automatically during normal `parse*()` and `suggest*()` flows, whether the parsers appear at the top level or inside combinators like `object()`, `tuple()`, `merge()`, and `concat()`. You do not need any special handling beyond using the dependency source and derived parser together.

Dependencies also work across parser combinators like `merge()` and `concat()`. For example, you can have the dependency source in one `object()` and the derived parser in another, then combine them with `merge()`:

```ts
import { dependency } from "@optique/core/dependency";
import { merge, object } from "@optique/core/constructs";
import { parseSync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));
const logLevelParser = modeParser.derive({
  metavar: "LEVEL",
  mode: "sync",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const,
});
// Dependency source and derived parser in separate objects
const parser = merge(
  object({ mode: option("--mode", modeParser) }),
  object({
    logLevel: option("--log-level", logLevelParser),
    name: option("--name", string()),
  }),
);

// Dependencies are resolved across merged objects
const result = parseSync(parser, ["--mode", "prod", "--log-level", "warn", "--name", "app"]);
// result.value = { mode: "prod", logLevel: "warn", name: "app" }
```

## Option ordering independence

The dependency system handles options in any order. Even if the dependent option appears before its dependency on the command line, the resolution works correctly:

```ts
import { dependency } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { parseSync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));

const logLevelParser = modeParser.derive({
  metavar: "LEVEL",
  mode: "sync",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const,
});

const parser = object({
  mode: option("--mode", modeParser),
  logLevel: option("--log-level", logLevelParser),
});
// --log-level appears before --mode, but resolution still works
const result = parseSync(parser, ["--log-level", "error", "--mode", "prod"]);
// result.value = { mode: "prod", logLevel: "error" }
```

## Default value behavior

When the dependency option is not provided, the derived parser uses its `defaultValue` function to determine the dependency value:

```ts
import { dependency } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { parseSync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));

const logLevelParser = modeParser.derive({
  metavar: "LEVEL",
  mode: "sync",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const, // Default to dev mode
});

const parser = object({
  mode: optional(option("--mode", modeParser)),
  logLevel: option("--log-level", logLevelParser),
});
// Without --mode, defaultValue() returns "dev"
// So "debug" is valid (it's in the dev mode choices)
const result = parseSync(parser, ["--log-level", "debug"]);
// result.value = { mode: undefined, logLevel: "debug" }
```

## Multiple dependencies with `deriveFrom()`

For parsers that depend on multiple options, use the `deriveFrom()` function instead of the `derive()` method:

```ts
import { dependency, deriveFrom } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";

// Create multiple dependency sources
const envParser = dependency(choice(["local", "staging", "production"] as const));
const regionParser = dependency(choice(["us", "eu", "asia"] as const));

// Create a parser that depends on both
const serverParser = deriveFrom({
  metavar: "SERVER",
  mode: "sync",
  dependencies: [envParser, regionParser] as const,
  factory: (env, region) => {
    // Generate valid servers based on both environment and region
    const servers = [];
    if (env === "local") {
      servers.push("localhost");
    } else {
      servers.push(`${env}-${region}-1`, `${env}-${region}-2`);
    }
    return choice(servers);
  },
  defaultValues: () => ["local", "us"] as const,
});

const parser = object({
  env: option("--env", envParser),
  region: option("--region", regionParser),
  server: option("--server", serverParser),
});
```

Like `derive()`, `deriveFrom()` also supports async factories. Use `deriveFromSync()` or `deriveFromAsync()` for explicit mode control:

```ts
import { dependency, deriveFromSync } from "@optique/core/dependency";
import { choice } from "@optique/core/valueparser";

const envParser = dependency(choice(["local", "staging", "production"] as const));
const regionParser = dependency(choice(["us", "eu", "asia"] as const));

// Explicitly sync factory
const serverParser = deriveFromSync({
  metavar: "SERVER",
  dependencies: [envParser, regionParser] as const,
  factory: (env, region) =>
    choice(env === "local" ? ["localhost"] : [`${env}-${region}-1`, `${env}-${region}-2`]),
  defaultValues: () => ["local", "us"] as const,
});
```

## Chaining derived dependency sources

_This behavior is available since Optique 1.3.0._

Wrap a derived parser with `dependency()` when later parsers need to depend on its resolved value. The result keeps both roles: it remains derived from its upstream source and becomes a source for the next level:

```ts
import { object } from "@optique/core/constructs";
import { dependency } from "@optique/core/dependency";
import { parseSync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";

const frameworkParser = dependency(choice(["fresh", "hono"] as const));

const packageManagerParser = dependency(
  frameworkParser.deriveSync({
    metavar: "PACKAGE_MANAGER",
    factory: (framework) => choice(framework === "fresh" ? ["deno"] : ["npm"]),
    defaultValue: () => "fresh" as const,
  }),
);

const storageParser = packageManagerParser.deriveSync({
  metavar: "STORAGE",
  factory: (packageManager) => choice(packageManager === "deno" ? ["kv"] : ["redis"]),
  defaultValue: () => "deno" as const,
});

const parser = object({
  // Field order does not determine dependency evaluation order.
  storage: option("--storage", storageParser),
  packageManager: option("--package-manager", packageManagerParser),
  framework: option("--framework", frameworkParser),
});

const result = parseSync(parser, [
  "--framework",
  "hono",
  "--package-manager",
  "npm",
  "--storage",
  "redis",
]);
```

The same composition works when the middle parser was created with `deriveFrom()` and therefore has several upstream sources. Synchronous and asynchronous modes continue to combine at each level, so one asynchronous source or factory makes every downstream parser asynchronous.

Optique resolves a chain in dependency order rather than object/tuple field order. A derived source publishes only its replayed value; its preliminary parse result, which may have used an upstream default, is never exposed to the next level. If an intermediate source is absent without failing, a downstream parser may use its own `defaultValue`/`defaultValues`. If an upstream value was provided but failed validation, that failure propagates instead, and the error includes the affected metavar chain.

## Shell completion support

The dependency system integrates with Optique's shell completion. When generating completions for a derived parser, the system is context-aware:

- If the dependency option has already been specified on the command line, completions are generated based on that actual value.
- If the dependency option hasn't been specified yet, the system uses the `defaultValue` to generate reasonable suggestions.

This means users get accurate completions that reflect the current state of their command line:

```ts
import { dependency } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { suggestAsync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";

const modeParser = dependency(choice(["dev", "prod"] as const));
const portParser = modeParser.derive({
  metavar: "PORT",
  mode: "sync",
  factory: (mode) => choice(mode === "dev" ? ["3000", "8080"] : ["80", "443"]),
  defaultValue: () => "dev" as const,
});

const parser = object({
  mode: option("--mode", modeParser),
  port: option("--port", portParser),
});
// With --mode prod already specified, completions show prod ports
const suggestions = await suggestAsync(parser, ["--mode", "prod", "--port", ""]);
// suggestions include "80" and "443" (prod mode ports)

// Without --mode, completions use defaultValue ("dev")
const defaultSuggestions = await suggestAsync(parser, ["--port", ""]);
// suggestions include "3000" and "8080" (dev mode ports)
```

## Practical example: Git-like CLI

Here's a more realistic example showing how dependencies can be used in a Git-like CLI where the valid branches depend on the remote:

```ts
declare function fetchRemotes(): string[];
declare function fetchBranches(remote: string): string[];
import { dependency } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";

// Remote is a dependency source
const remoteParser = dependency(choice(fetchRemotes()));

// Branch depends on which remote is selected
const branchParser = remoteParser.derive({
  metavar: "BRANCH",
  mode: "sync",
  factory: (remote) => choice(fetchBranches(remote)),
  defaultValue: () => "origin",
});

const pushCommand = object({
  remote: argument(remoteParser),
  branch: argument(branchParser),
  force: option("-f", "--force"),
});
```

## Interactive sources

_This behavior is available since Optique 1.3.0._

A dependency source can be wrapped in a prompt fallback such as `prompt()` from _@optique/inquirer_ or _@optique/clack_. When the command line omits the source option and the prompt supplies the value interactively, the prompted value registers as the dependency value, so derived parsers observe the value the user actually selected:

```ts
import { object } from "@optique/core/constructs";
import { dependency } from "@optique/core/dependency";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
import { prompt } from "@optique/inquirer";

const modeParser = dependency(choice(["dev", "prod"] as const));

const portParser = modeParser.derive({
  metavar: "PORT",
  mode: "sync",
  factory: (mode) => choice(mode === "dev" ? ["3000", "8080"] : ["80", "443"]),
  defaultValue: () => "dev" as const,
});

const parser = object({
  mode: prompt(option("--mode", modeParser), {
    type: "select",
    message: "Select mode:",
    choices: ["dev", "prod"],
  }),
  port: option("--port", portParser),
});
// With --port 443 and no --mode, the prompt asks for the mode first, and
// the answer determines which ports --port accepts.
```

A derived parser behaves identically whether the dependency value came from the command line, an environment or configuration binding, or a prompt. Existing precedence is unchanged: the prompt runs only after the command line and earlier fallback sources fail to produce a value.

A prompted source and its consumers can live anywhere within the same `object()`, `tuple()`, `seq()`, `concat()`, or `merge()` composition, including fields contributed through `merge()` children and sources nested in child constructs such as `concat()` child tuples. A prompted source transformed with `map()` registers its pre-transform value, so consumers derive from the value the prompt produced rather than the mapped result. To make its value available before derived parsers re-evaluate, a dependency-source prompt runs before ordinary prompts, so it may be displayed before a non-source prompt declared earlier in the same object. When the user cancels a source prompt, the parse fails immediately and later prompts do not run.

The relationship also works in the opposite direction: a prompt's own configuration can be derived from dependency values with `derivePromptConfig()` from _@optique/prompt_ (re-exported by _@optique/inquirer_ and _@optique/clack_). The resolver receives the published source values and produces the prompt configuration right before the prompt runs, so a later question can adapt its choices to earlier answers:

```ts
import { object } from "@optique/core/constructs";
import { dependency } from "@optique/core/dependency";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
import { derivePromptConfig, prompt } from "@optique/inquirer";

const framework = dependency(choice(["fresh", "hono"] as const));
const packageManager = dependency(
  framework.deriveSync({
    metavar: "PACKAGE_MANAGER",
    factory: (value) => choice(value === "fresh" ? ["deno"] : ["npm", "pnpm"]),
    defaultValue: () => "fresh" as const,
  }),
);
const storage = packageManager.deriveSync({
  metavar: "STORAGE",
  factory: (pm) => choice(pm === "deno" ? ["kv"] : ["redis", "postgres"]),
  defaultValue: () => "deno" as const,
});

const parser = object({
  framework: prompt(option("--framework", framework), {
    type: "select",
    message: "Web framework:",
    choices: ["fresh", "hono"],
  }),
  packageManager: prompt(
    option("--package-manager", packageManager),
    derivePromptConfig(framework, (value) => ({
      type: "select",
      message: "Package manager:",
      choices: value === "fresh" ? ["deno"] : ["npm", "pnpm"],
    })),
  ),
  storage: option("--storage", storage),
});
// The package manager prompt derives its choices from the framework
// answer. The same answer constrains --package-manager on the CLI, then
// determines which storages --storage accepts.
```

Such a prompt is a consumer in the dependency graph, and it may be a source at the same time, as above. The scheduler runs it only after the sources its resolver reads have published, whether their values came from the command line, a binding, or another prompt. See the _@optique/prompt_ documentation for resolver defaults, failure behavior, and the runtime condition form.

A source inside a `conditional()` or a `command()` also reaches consumers declared next to that construct, and it does so whether the value was typed on the command line or answered interactively: the `conditional()` discriminator, the fields of the selected branch, and the subtree of a selected command all register into the enclosing runtime. When nothing on the command line selects a branch, the branch chosen by the discriminator's completion—including a prompted discriminator's answer, and the default branch when no named branch applies—is resolved once before derived parsers re-evaluate, and the same selection is reused by the final completion. One limitation: a prompted discriminator that does not wrap a dependency source cannot participate in this early branch resolution, so sources inside the branch it selects only complete during the conditional's own completion. Wrap the discriminator's value parser with `dependency()` when sibling consumers need those branch sources before dependency replay.

## Evaluation order and failures

Dependency evaluation follows the active source graph. Independent nodes keep their declaration order, while each source is resolved before the derived parsers that consume it. This applies equally to `object()` and `tuple()` and to sources exposed through selected `conditional()`/`command()` branches.

Suggestions use values already present in parser state, plus declared `defaultValue`/`defaultValues` fallbacks when a source is absent. They never run prompts, prompt configuration resolvers, or other effectful completions. During real completion, effectful sources run serially and at most once per parse operation. Their results and failures are scoped to that operation.

A prompt configured with `derivePromptConfig()` is a consumer in this graph, so its sources resolve before the prompt regardless of field order. The same rules apply when a `conditional()` chooses its branch during completion:

| Situation                                                                                   | Result                                                                                                        |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| A selected branch reads a source declared after the conditional                             | The source resolves before the branch consumer.                                                               |
| Only an unselected branch reads an effectful source                                         | The source's prompt or other effect does not run.                                                             |
| A speculative branch conflicts with the completed discriminator                             | The parse fails before effects needed only by the rejected branch run.                                        |
| An absent `optional()` occurrence or unselected nested alternative could provide the source | It does not hide a later occurrence that actually publishes a value.                                          |
| The selected branch publishes a repeated source                                             | Consumers inside the branch read that value; consumers after the conditional read the later outer occurrence. |
| A selected route contains only a `withDefault()` occurrence                                 | The default fills the source only if no awaited occurrence has published it.                                  |
| The command line already committed the branch                                               | The branch joins the enclosing scope and ordinary declaration precedence applies.                             |

For a repeated source, the branch's publish stays confined to that branch. It serves the branch's consumers without replacing the later outer occurrence seen by consumers after the conditional.

Cycles are checked against the selected branch's actual providers and consumers. Edges from branches that cannot be selected together do not form a cycle.

An invalid source never falls back to its default. The failure propagates through every derived source that consumes it—including prompts whose configurations read it—and diagnostics show the metavars along that dependency path. Optique also rejects a cycle in the active runtime graph with the involved paths/metavars, although ordinary `derive()` and `deriveFrom()` composition constructs an acyclic graph by value; derived prompt configurations can introduce cycles, which fail with the same diagnostic. An apparent cycle whose edges belong to `conditional()` branches that cannot be selected together is not a real cycle and is not rejected: the judgment is made against the selected branch's actual providers and consumers.

# Derived defaults

_This API is available since Optique 1.2.0._

The _@optique/derived-defaults_ package lets you compute fallback values from values that Optique has already parsed. This is useful when one option has a natural default that depends on another option, but the user should still be able to override it explicitly.

The fallback priority is:

1.  CLI argument
2.  Derived default
3.  Static default
4.  Error

## Basic usage

### 1. Create a derived-default context

Call `createDerivedDefaults()` with resolver functions. Each resolver receives the first-pass parse seed and returns either a fallback value or `undefined` when it has no value to provide.

The seed is best-effort: it is available only after Optique can produce a phase-two value, and some fields may still be missing while required options are unresolved. Write resolvers to check the fields they depend on and return `undefined` when the dependency is absent.

```ts
import { createDerivedDefaults } from "@optique/derived-defaults";

const derived = createDerivedDefaults({
  workspaceRoot: (parsed: { readonly serviceRoot?: string }) =>
    parsed.serviceRoot == null ? undefined : `${parsed.serviceRoot}/workspace`,
});
```

### 2. Bind parsers to derived values

Use `bindDerivedDefault()` around the parser that should receive the derived fallback:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

const derived = createDerivedDefaults({
  workspaceRoot: (parsed: { readonly serviceRoot?: string }) =>
    parsed.serviceRoot == null ? undefined : `${parsed.serviceRoot}/workspace`,
});

const parser = object({
  serviceRoot: option("--service-root", string()),
  workspaceRoot: bindDerivedDefault(option("--workspace-root", string()), {
    context: derived.context,
    key: "workspaceRoot",
  }),
});
```

### 3. Run with contexts

Pass the derived-default context through `contexts`. Optique first parses the CLI input, then calls your resolvers with that parsed value and completes the bound parsers from the resulting annotations.

> [!WARNING] `bindDerivedDefault()` only reads derived values when its context is registered with the runner. Omitting `contexts: [derived.context]` from the `run()` call causes the parser to fall back to a static default if one exists or fail as a missing value.

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

const derived = createDerivedDefaults({
  workspaceRoot: (parsed: { readonly serviceRoot?: string }) =>
    parsed.serviceRoot == null ? undefined : `${parsed.serviceRoot}/workspace`,
});

const parser = object({
  serviceRoot: option("--service-root", string()),
  workspaceRoot: bindDerivedDefault(option("--workspace-root", string()), {
    context: derived.context,
    key: "workspaceRoot",
  }),
});

const result = await runAsync(parser, {
  args: ["--service-root", "/srv/api"],
  contexts: [derived.context],
});

console.log(result.workspaceRoot); // "/srv/api/workspace"
```

## Priority order

CLI arguments always win over derived values. If the resolver returns `undefined`, `bindDerivedDefault()` falls through to the static `default` value when one is provided:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

const derived = createDerivedDefaults({
  token: (parsed: { readonly service?: string }) =>
    parsed.service == null ? undefined : `${parsed.service}-token`,
});

const parser = object({
  service: option("--service", string()),
  token: bindDerivedDefault(option("--token", string()), {
    context: derived.context,
    key: "token",
    default: "local-token",
  }),
});

const cliValue = await runAsync(parser, {
  args: ["--service", "api", "--token", "manual"],
  contexts: [derived.context],
});

const derivedValue = await runAsync(parser, {
  args: ["--service", "api"],
  contexts: [derived.context],
});

console.log(cliValue.token); // "manual"
console.log(derivedValue.token); // "api-token"
```

## Validation

Derived and static fallback values are validated through the wrapped parser. For example, a derived port number must still satisfy the `integer()` parser's range constraints:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

const derived = createDerivedDefaults({
  port: (parsed: { readonly profile?: string }) =>
    parsed.profile == null ? undefined : parsed.profile === "public" ? 443 : 8080,
});

const parser = object({
  profile: option("--profile", string()),
  port: bindDerivedDefault(option("--port", integer({ min: 1, max: 65535 })), {
    context: derived.context,
    key: "port",
  }),
});
```

## Async resolvers

Resolvers may return promises. Use `runAsync()` or another async runner when a resolver is asynchronous:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

declare function loadToken(service: string): Promise<string>;

const derived = createDerivedDefaults({
  token: (parsed: { readonly service?: string }) =>
    parsed.service == null ? undefined : loadToken(parsed.service),
});

const parser = object({
  service: option("--service", string()),
  token: bindDerivedDefault(option("--token", string()), {
    context: derived.context,
    key: "token",
  }),
});

const result = await runAsync(parser, {
  args: ["--service", "api"],
  contexts: [derived.context],
});
```

## Help defaults

Derived values are computed from runtime parse results, so help text cannot show the exact default value without parsing first. Use `defaultDescription` to document how the value is derived. It accepts any Optique `Message`, so you can reference option names or use styled message fragments:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { message, optionName } from "@optique/core/message";
import { string } from "@optique/core/valueparser";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

const derived = createDerivedDefaults({
  workspaceRoot: (parsed: { readonly serviceRoot?: string }) =>
    parsed.serviceRoot == null ? undefined : `${parsed.serviceRoot}/workspace`,
});

const parser = object({
  serviceRoot: option("--service-root", string()),
  workspaceRoot: bindDerivedDefault(option("--workspace-root", string()), {
    context: derived.context,
    key: "workspaceRoot",
    defaultDescription: message`derived from ${optionName("--service-root")}`,
  }),
});
```

## Composing with other sources

`bindDerivedDefault()` composes with other source wrappers. The outermost wrapper decides the higher-priority source, but wrapper-specific missing-value semantics still apply. For example, put `bindEnv()` outside `bindDerivedDefault()` when an environment variable should override the derived value:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { bindEnv, createEnvContext } from "@optique/env";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";

const env = createEnvContext({ prefix: "APP_" });
const derived = createDerivedDefaults({
  port: (parsed: { readonly profile?: string }) =>
    parsed.profile == null ? undefined : parsed.profile === "public" ? 443 : 8080,
});

const parser = object({
  profile: option("--profile", string()),
  port: bindEnv(
    bindDerivedDefault(option("--port", integer()), {
      context: derived.context,
      key: "port",
      default: 3000,
    }),
    {
      context: env,
      key: "PORT",
      parser: integer(),
    },
  ),
});
```

This parser resolves `port` as CLI > environment variable > derived default > static default. If you also use `bindConfig()`, place the default on the config wrapper when the configuration layer owns the missing-value fallback, or keep the wrappers separate for options whose fallback source should remain independent.

# Shell completion

_This API is available since Optique 0.6.0._

Shell completion enhances command-line user experience by providing intelligent suggestions for commands, options, and arguments as users type. Optique provides built-in completion support for Bash, zsh, fish, PowerShell, and Nushell that integrates seamlessly with the existing parser architecture.

Unlike many CLI frameworks that require separate completion definitions, Optique's completion system leverages the same parser structure used for argument parsing. This eliminates code duplication and ensures completion suggestions stay synchronized with your CLI's actual behavior.

## How completion works

Optique's completion system operates through three key components:

`Parser.suggest()` methods : Each parser provides completion suggestions based on the current parsing context

Shell script generation : Optique generates completion scripts for Bash, zsh, fish, PowerShell, and Nushell that integrate with shell completion systems

Runtime completion : Your application automatically handles completion requests triggered by the generated scripts

When a user presses Tab, the shell calls your application with special arguments that Optique intercepts. Your parsers provide suggestions for the current context, which are then filtered and displayed by the shell.

```ts
import { object } from "@optique/core/constructs";
import { argument, option } from "@optique/core/primitives";
import { string, choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  format: option("-f", "--format", choice(["json", "yaml", "xml"])),
  input: argument(string({ metavar: "FILE" })),
});

// Enable completion with a single option
const config = run(parser, { completion: "both" });
```

Users can then generate and install completion scripts:

```bash
myapp completion bash > ~/.bashrc.d/myapp.bash
source ~/.bashrc.d/myapp.bash
```

```zsh
myapp completion zsh > ~/.zsh/completions/_myapp
```

```fish
myapp completion fish > ~/.config/fish/completions/myapp.fish
```

```powershell
myapp completion pwsh > $PROFILE/../myapp-completion.ps1
Add-Content $PROFILE ". $PROFILE/../myapp-completion.ps1"
```

```nushell
myapp completion nu | save myapp-completion.nu
source myapp-completion.nu
```

## The `Suggestion` type

Optique uses a discriminated union to represent different types of completion suggestions:

```ts
import type { Message } from "@optique/core/message";
export type Suggestion =
  | {
      readonly kind: "literal";
      readonly text: string;
      readonly description?: Message;
    }
  | {
      readonly kind: "file";
      readonly pattern?: string;
      readonly prefix?: string;
      readonly type: "file" | "directory" | "any";
      readonly extensions?: readonly string[];
      readonly includeHidden?: boolean;
      readonly description?: Message;
    };
```

### Literal suggestions

Literal suggestions provide exact text completions for things like option names, subcommands, or predefined values:

```ts
import { type Parser, suggest } from "@optique/core/parser";
const parser = {} as unknown as Parser<"sync", unknown, unknown>;
// Suggests: ["--format", "--input", "--help"]
const suggestions = suggest(parser, ["--"]);
```

### File suggestions

File suggestions delegate completion to the shell's native file system integration. This provides better performance and handles platform-specific behaviors like symlinks, permissions, and hidden files:

```ts
import { argument } from "@optique/core/primitives";
import { path } from "@optique/run/valueparser";
// Uses shell's native file completion
const fileParser = argument(path({ extensions: [".json", ".yaml"] }));
```

## `Parser.suggest()` methods

All Optique parsers implement an optional `suggest()` method that provides context-aware completion suggestions. Parser combinators automatically compose suggestions from their constituent parsers.

### Primitive parser suggestions

Primitive parsers provide suggestions based on their specific roles:

```ts
import { type Parser, suggest } from "@optique/core/parser";
import { argument, command, option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
const parser = {} as unknown as Parser<"sync", unknown, unknown>;
// Option parsers suggest their names
suggest(option("-v", "--verbose"), ["--v"]);
// Returns: [{ kind: "literal", text: "--verbose" }]

// Command parsers suggest their command names
suggest(command("build", parser), ["bu"]);
// Returns: [{ kind: "literal", text: "build" }]

// Command aliases are suggested too
suggest(command("install", parser, { aliases: ["i"] }), [""]);
// Returns: [{ kind: "literal", text: "install" },
//           { kind: "literal", text: "i" }]

// Argument parsers delegate to their value parsers
suggest(argument(choice(["start", "stop"])), ["st"]);
// Returns: [{ kind: "literal", text: "start" }, { kind: "literal", text: "stop" }]
```

### Combinator composition

Parser combinators automatically combine suggestions from their constituent parsers:

```ts
import { object } from "@optique/core/constructs";
import { suggest } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
const parser = object({
  action: option("-a", "--action", choice(["start", "stop"])),
  verbose: option("-v", "--verbose"),
});

// Suggests all available options
suggest(parser, ["--"]);
// Returns: ["--action", "--verbose", "--help"]

// Suggests values for specific options
suggest(parser, ["--action", "st"]);
// Returns: ["start", "stop"]
```

### Context-aware suggestions

The `suggest()` method receives the current parsing context, allowing for sophisticated completion logic:

```ts
import { object, or } from "@optique/core/constructs";
import { suggest } from "@optique/core/parser";
import { argument, constant } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { path } from "@optique/run/valueparser";
// Suggests different options based on what's already parsed
const parser = or(
  object({ command: constant("build"), target: argument(string()) }),
  object({ command: constant("test"), file: argument(path()) }),
);

suggest(parser, ["build", ""]);
// Suggests completions for 'target' argument

suggest(parser, ["test", ""]);
// Suggests completions for 'file' argument
```

### Completing attached short-option values

_This feature is available since Optique 1.4.0._

Value completion recognizes [attached short-option values](#attached-short-option-values). For example, if `-f` takes a value and `-x` is a flag, `-fj` and `-xfj` both complete values starting with `j`. File suggestions still use the shell's native path completion.

## `ValueParser.suggest()` methods

Value parsers provide domain-specific completion suggestions for their respective data types. Optique includes several built-in value parsers with intelligent completion support.

### Built-in value parser suggestions

```ts
import { choice, locale, url } from "@optique/core/valueparser";
import { timeZone } from "@optique/temporal";
// URL parser suggests protocol completions
const urlParser = url({ allowedProtocols: ["https:", "http:", "ftp:"] });
urlParser.suggest?.("ht");
// Returns: ["http://", "https://"]

// Choice parser suggests available options
const formatParser = choice(["json", "yaml", "xml"]);
formatParser.suggest?.("j");
// Returns: ["json"]

// Locale parser suggests common locale identifiers
const localeParser = locale();
localeParser.suggest?.("en");
// Returns: ["en", "en-US", "en-GB", "en-CA", ...]

// Timezone parser uses Intl.supportedValuesOf for dynamic suggestions
const timezoneParser = timeZone();
timezoneParser.suggest?.("America/");
// Returns: ["America/New_York", "America/Chicago", ...]
```

### Custom value parser suggestions

You can implement `suggest()` methods in custom value parsers:

```ts
import type { ValueParser } from "@optique/core/valueparser";
function customParser(): ValueParser<"sync", string> {
  return {
    mode: "sync",
    metavar: "CUSTOM",
    placeholder: "",
    parse(input) {
      // Parsing logic...
    },
    format(value) {
      return value;
    },
    *suggest(prefix) {
      const options = ["option1", "option2", "option3"];
      for (const option of options) {
        if (option.startsWith(prefix.toLowerCase())) {
          yield { kind: "literal", text: option };
        }
      }
    },
  };
}
```

### Adding suggestions to an existing parser

When an existing value parser such as `integer()` or `string()` already accepts the right input and only completion is missing, wrap it with `withSuggestions()` instead of writing a new value parser. Parsing, formatting, and validation stay with the wrapped parser:

```ts
declare function listBranches(prefix: string): Promise<string[]>;
import { string, withSuggestions } from "@optique/core/valueparser";

const branch = withSuggestions(string({ metavar: "BRANCH" }), {
  mode: "async",
  suggest: (prefix) => listBranches(prefix),
});
```

The wrapper filters literal candidates by the prefix and turns provider failures into empty or partial completion, so the contract below is handled for you. See the [`withSuggestions()` reference](#withsuggestions-combinator) for modes, existing suggestions, and dependencies.

### Async completion sources

When the candidate set for completions depends on network I/O, filesystem reads, a remote API, or any other source that requires `await`, implement `suggest()` as an `async` generator. The runtime consumes it with `for await` transparently; the sync and async completion paths stay separated at the top level.

#### The async suggest contract

- Only yield items whose `text` starts with `prefix`. Shells do not always re-filter the result, so filtering is the generator's responsibility.
- Wrap the entire generator body in `try`/`catch`. Completion is best-effort: a network failure must never propagate as an uncaught exception, because that would break the user's shell session. Log the error and return whatever has been yielded so far.
- Yielding in multiple batches is fine. Do not rely on side effects from later yields—the runtime may stop consuming the generator early.

#### Example: GitHub issue number parser

The example below parses a GitHub issue number (such as `#42`) and provides async completion by fetching open issues from the GitHub API:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import type { Suggestion } from "@optique/core/parser";
import { message } from "@optique/core/message";
import { getLogger } from "@logtape/logtape";

const logger = getLogger(["myapp", "parsers"]);
function issueNumber(repo: string): ValueParser<"async", number> {
  return {
    mode: "async",
    metavar: "ISSUE",
    placeholder: 0,
    async parse(input: string): Promise<ValueParserResult<number>> {
      if (!/^#?\d+$/.test(input)) {
        return {
          success: false,
          error: message`Expected a GitHub issue number, got ${input}.`,
        };
      }
      return { success: true, value: Number(input.replace(/^#/, "")) };
    },
    format(value: number): string {
      return `#${value}`;
    },
    async *suggest(prefix: string): AsyncIterable<Suggestion> {
      const q = prefix.replace(/^#/, "");
      if (!/^\d*$/.test(q)) return;
      // Normalize so that typing "42" suggests "#42" just like typing "#4" would.
      const normalizedPrefix = prefix.startsWith("#") ? prefix : `#${prefix}`;
      // Guard against path-traversal: require exactly owner/repo with no empty,
      // ".", or ".." segments (encodeURIComponent does not encode dots).
      const repoSegments = repo.split("/");
      if (
        repoSegments.length !== 2 ||
        repoSegments.some((s) => s === "" || s === "." || s === "..")
      )
        return;
      const repoPath = repoSegments.map(encodeURIComponent).join("/");
      try {
        const resp = await fetch(
          `https://api.github.com/repos/${repoPath}/issues?state=open&per_page=30`,
        );
        if (!resp.ok) return;
        const issues = (await resp.json()) as ReadonlyArray<{
          readonly number: number;
          readonly title: string;
          readonly pull_request?: unknown;
        }>;
        for (const issue of issues) {
          if (issue.pull_request != null) continue; // GitHub /issues also returns PRs
          const text = `#${issue.number}`;
          if (!text.startsWith(normalizedPrefix)) continue;
          yield {
            kind: "literal",
            text,
            description: message`${issue.title}`,
          };
        }
      } catch (error) {
        logger.debug("GitHub issue suggestion failed.", { repo, error });
      }
    },
  };
}
```

Four things to notice:

- The `try`/`catch` wraps the entire generator body. An unreachable API produces an empty completion list, not a crash.
- `pull_request != null` skips pull requests, because the GitHub `/issues` endpoint returns both issues and PRs.
- The prefix is normalized to start with `#` before filtering, so that a user typing `42` gets the same suggestions as one typing `#42`.
- The `description` field uses `` message`…` `` so richer shells (zsh, fish, PowerShell, Nushell) display the issue title alongside the number. Plain Bash ignores it.

#### Combining multiple sources

When completions span multiple backends, merge them in one generator with a dedup `Set` and yield in priority order. The _@optique/git_ package's `gitRef` parser demonstrates this pattern—it yields branches first, then tags, then commits, deduplicating by name:

```ts
import type { Suggestion } from "@optique/core/parser";
import { message } from "@optique/core/message";

async function* listBranches(prefix: string): AsyncIterable<string> {
  yield "main";
  yield "develop";
}
async function* listTags(prefix: string): AsyncIterable<string> {
  yield "v1.0.0";
  yield "v2.0.0";
}
async function* suggestRef(prefix: string): AsyncIterable<Suggestion> {
  const seen = new Set<string>();
  for await (const name of listBranches(prefix)) {
    if (seen.has(name)) continue;
    seen.add(name);
    yield { kind: "literal", text: name, description: message`branch` };
  }
  for await (const name of listTags(prefix)) {
    if (seen.has(name)) continue;
    seen.add(name);
    yield { kind: "literal", text: name, description: message`tag` };
  }
}
```

#### Bounding expensive lookups

Pass a depth or page-size limit via constructor options and validate it at parser-construction time. The _@optique/git_ package uses `suggestionDepth` as the canonical option name; following the same name makes your parsers consistent with the existing ecosystem:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import type { Suggestion } from "@optique/core/parser";
function remoteParser(
  endpoint: string,
  options?: { readonly suggestionDepth?: number },
): ValueParser<"async", string> {
  const depth = options?.suggestionDepth ?? 50;
  if (!Number.isInteger(depth) || depth < 1) {
    throw new RangeError("suggestionDepth must be a positive integer.");
  }
  return {
    mode: "async",
    metavar: "VALUE",
    placeholder: "",
    async parse(input: string): Promise<ValueParserResult<string>> {
      return { success: true, value: input };
    },
    format(value: string): string {
      return value;
    },
    async *suggest(prefix: string): AsyncIterable<Suggestion> {
      try {
        const resp = await fetch(`${endpoint}?q=${encodeURIComponent(prefix)}&limit=${depth}`);
        if (!resp.ok) return;
        const items = (await resp.json()) as readonly string[];
        for (const item of items) {
          if (item.startsWith(prefix)) {
            yield { kind: "literal", text: item };
          }
        }
      } catch {
        // Swallow errors — log via your logger in production.
      }
    },
  };
}
```

See Git integration for a complete real-world example backed by an actual Git repository.

## Shell script generation

Optique generates completion scripts that integrate with each shell's native completion system. The generated scripts handle the complexity of shell integration while delegating suggestion logic to your application.

### Bash completion

Bash completion scripts use the `complete` command to register completion functions. The generated script handles:

- Option and command name completion
- Value completion for options with `=` syntax
- Native file completion using `compgen`
- Proper handling of special characters and spaces

### zsh completion

zsh completion scripts use the `compdef` system and `_describe` function for rich completion display. The generated script supports:

- Completion descriptions displayed alongside suggestions
- Native file completion using `_files`
- Advanced completion contexts and filtering
- Integration with zsh's completion styling system

### fish completion

fish completion scripts use a function-based approach with the `complete` command. The generated script provides:

- Tab-separated completion descriptions (`value\tdescription` format)
- Automatic argument parsing using `commandline` utility
- Native file completion using fish globbing and string matching
- Extension filtering and hidden file handling
- Auto-loading from _~/.config/fish/completions/_ directory

### PowerShell completion

PowerShell completion scripts use `Register-ArgumentCompleter` with the `-Native` parameter to integrate with PowerShell's completion system. The generated script provides:

- AST-based argument extraction for robust parsing
- `CompletionResult` objects with descriptions and tooltips
- Native file completion using `Get-ChildItem`
- Support for hidden files and extension filtering
- Cross-platform compatibility (Windows, Linux, macOS)

### Nushell completion

Nushell completion scripts use the `$env.config.completions.external.completer` system to provide completions for external commands. The generated script provides:

- Custom completer registration that integrates with Nushell's completion system
- Context-aware completion using custom argument parsing
- Structured data return values with `value` and `description` fields
- Native file completion using Nushell's `ls` command and `match` expressions
- Tab-separated encoding format for CLI communication
- Support for file type filtering and hidden file handling
- Automatic preservation of existing completers for other commands

## Integration with `run()`

The `run()` function from _@optique/run_ provides seamless completion integration. Enable completion by adding the `completion` option to your `run()` configuration.

### Completion configuration

```ts
import { object } from "@optique/core/constructs";
import { argument, option } from "@optique/core/primitives";
import { string, choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  format: option("-f", "--format", choice(["json", "yaml"])),
  input: argument(string()),
});

const config = run(parser, { completion: "both" });
```

### Completion configuration

The `command` and `option` properties control how completion is triggered:

`command: true` : Completion via subcommand (`myapp completion bash`)

`option: true` : Completion via option (`myapp --completion bash`)

Both can be enabled simultaneously.

### Command name customization

By default, the completion command is named `completion` and the option is `--completion`. You can customize the command name by passing a configuration object instead of `true`:

```ts
import { object } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = object({});

const config = run(parser, {
  completion: {
    command: { names: ["completions"] }, // Use "completions" command name
    option: true,
  },
});
```

To register multiple command names (e.g., both singular and plural), pass an array. Additional names after the first are hidden from help output by default:

```ts
import { object } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = object({});

run(parser, {
  completion: {
    command: { names: ["completion", "completions"] },
    option: true,
  },
});
```

### Automatic handling

When completion is enabled, the `run()` function automatically:

- Detects completion requests before normal argument parsing
- Generates shell scripts when requested
- Provides runtime completion suggestions
- Handles output formatting for each shell
- Exits with appropriate status codes

File suggestions can include a literal `prefix`, such as `output=`, since version 1.1.13. The `pattern` still contains the full suggestion. Native completion excludes the prefix from filesystem matching and restores it when inserting a candidate. Regenerate installed completion scripts after upgrading to use this behavior.

### Custom shell support

By default, Optique provides completion for Bash, zsh, fish, PowerShell, and Nushell. You can add custom shell completions or override the defaults using the `shells` option:

```ts
import type { ShellCompletion } from "@optique/core/completion";
import { object } from "@optique/core/constructs";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  name: argument(string()),
});

// Create a custom shell completion
const customShell: ShellCompletion = {
  name: "custom",
  generateScript(programName: string, args: readonly string[] = []): string {
    return `# Custom shell completion script for ${programName}`;
  },
  *encodeSuggestions(suggestions) {
    for (const suggestion of suggestions) {
      if (suggestion.kind === "literal") {
        yield `${suggestion.text}\n`;
      }
    }
  },
};

run(parser, {
  completion: {
    command: true,
    option: true,
    shells: { custom: customShell }, // Add custom shell
  },
});
```

Custom adapters that handle file suggestions should honor `prefix`: when it literally leads both `pattern` and the current word, remove it from both before matching paths, then prepend it to inserted candidates. Otherwise, ignore the prefix. Treat it as text rather than a glob or regular expression.

The custom shell completion will be merged with the default shells, making all shells available. You can also override default shells by using the same name (e.g., `bash`, `zsh`, `fish`, `pwsh`, or `nu`).

## Setup instructions

Follow these steps to add shell completion to your CLI application:

### 1. Enable completion in your application

```ts
import type { Parser } from "@optique/core/parser";
const parser = {} as unknown as Parser<"sync", unknown, unknown>;
import { run } from "@optique/run";

const config = run(parser, { completion: "both" });
```

### 2. Generate completion scripts

Users can generate completion scripts for their preferred shell:

```bash
myapp completion bash > ~/.bashrc.d/myapp.bash
```

```zsh
myapp completion zsh > ~/.zsh/completions/_myapp
# or
myapp completion zsh > ~/.oh-my-zsh/completions/_myapp
```

```fish
myapp completion fish > ~/.config/fish/completions/myapp.fish
```

```powershell
myapp completion pwsh > myapp-completion.ps1
```

```nushell
myapp completion nu | save myapp-completion.nu
```

### 3. Source or install the completion script

```bash
# Bash: Source the script in your shell configuration
echo "source ~/.bashrc.d/myapp.bash" >> ~/.bashrc
```

```zsh
# zsh: Ensure completion directory is in fpath
# (usually automatic with oh-my-zsh)
```

```fish
# fish: Completions are automatically loaded from ~/.config/fish/completions/
# No additional configuration needed - just restart fish or run:
fish_update_completions
```

```powershell
# PowerShell: Add to your profile
Add-Content $PROFILE ". $PWD/myapp-completion.ps1"
# Or load in current session
. ./myapp-completion.ps1
```

```nushell
# Nushell: Source the completion script in your config
# The script automatically registers the completer when loaded
source myapp-completion.nu

# Or add to your config file to load on startup:
# echo "source ~/myapp-completion.nu" | save --append $nu.config-path
```

### 4. Test completion

```bash
# Test that completion is working
myapp <TAB>
myapp --format <TAB>
myapp --format=<TAB>
```

### Distribution considerations

For published CLI tools, consider:

- Including completion installation instructions in your _README_
- Providing install scripts that automatically set up completion
- Supporting common completion directories (_/etc/bash_completion.d/_, _/usr/share/zsh/site-functions/_)
- Documenting completion setup in your help text

Completion significantly improves CLI usability and is expected by users of modern command-line tools. Optique's built-in support makes adding completion straightforward while maintaining type safety and consistency with your parser definitions.

# Man pages

_This API is available since Optique 0.10.0._

Man pages are the traditional Unix documentation format, providing offline help that users can access with the `man` command. Optique can generate man pages directly from your parser definitions, ensuring documentation stays synchronized with your CLI's actual behavior.

For one file covering a CLI and its subcommands, see [Markdown command references](#markdown-command-references).

The _@optique/man_ package generates man pages in the standard man(7) roff format, compatible with `groff`, `mandoc`, and other man page processors.

## Basic usage

The `generateManPage()` function creates a man page from a parser:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { option, argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { generateManPage } from "@optique/man";

const parser = object({
  output: option("-o", "--output", string(), {
    description: message`Output file path.`,
  }),
  verbose: option("-v", "--verbose", {
    description: message`Enable verbose output.`,
  }),
  input: argument(string({ metavar: "FILE" }), {
    description: message`Input file to process.`,
  }),
});

const manPage = generateManPage(parser, {
  name: "myapp",
  section: 1,
  date: "January 2026",
});

console.log(manPage);
```

This generates a complete man page with NAME, SYNOPSIS, DESCRIPTION, and OPTIONS sections.

## Using with Program

_This feature is available since Optique 0.10.0._

If you're using the [`Program`](#using-the-program-interface) interface, `generateManPage()` can extract metadata directly from your program:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { generateManPage } from "@optique/man";

const prog = defineProgram({
  parser: object({
    config: option("-c", "--config", string(), {
      description: message`Path to configuration file.`,
    }),
  }),
  metadata: {
    name: "myapp",
    version: "1.0.0",
    author: message`Hong Minhee <hong@minhee.org>`,
    bugs: message`https://github.com/dahlia/optique/issues`,
  },
});

// Metadata is automatically extracted from the program
const manPage = generateManPage(prog, { section: 1 });
```

The following metadata fields are shared between `Program` and man pages:

- `name`: Program name
- `version`: Version string
- `brief`: Brief description for the NAME section
- `description`: Detailed description for the DESCRIPTION section
- `author`: Author information
- `bugs`: Bug reporting URL
- `examples`: Usage examples
- `footer`: Footer text

You can still override any of these by passing them in the options:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { generateManPage } from "@optique/man";

const prog = defineProgram({
  parser: object({}),
  metadata: {
    name: "myapp",
    version: "1.0.0",
  },
});
const manPage = generateManPage(prog, {
  section: 1,
  version: "2.0.0", // Overrides the version from metadata
  date: new Date(),
  manual: "User Commands",
});
```

## Man page options

The `generateManPage()` function accepts several options to customize the generated man page:

`name` : The program name displayed in the header and NAME section. This is required.

`section` : The manual section number (1-8). Section 1 is for user commands, which is typically what CLI applications use.

`date` : The date shown in the footer. Can be a string (e.g., `"January 2026"`) or a `Date` object. If omitted, no date is shown.

`version` : The version string shown in the footer (e.g., `"1.0.0"`).

`manual` : The manual title shown centered in the header. Defaults to `"User Commands"` for section 1.

`author` : Author information as a `Message` for the AUTHOR section.

`seeAlso` : An array of related manual page references for the SEE ALSO section. Each entry is an object with `name` and `section` properties.

`bugs` : A `Message` describing how to report bugs, shown in the BUGS section.

`examples` : A `Message` with usage examples, shown in the EXAMPLES section.

`brief` : A `Message` for the NAME section's brief description. When provided, this overrides the brief from the parser's documentation.

`description` : A `Message` for the DESCRIPTION section. When provided, this overrides the description from the parser's documentation.

`footer` : A `Message` appended at the end of the man page as footer text. When provided, this overrides the footer from the parser's documentation.

## Defaults and choices

_This feature is available since Optique 1.4.0._

Man pages label default values as `(default: value)` instead of `[value]`. This also changes the output of the `optique-man` CLI. Defaults and choices are still shown automatically.

The `showDefault` option accepts `false` to hide defaults, `true` to use the `(default: value)` format, or an object with `prefix` and `suffix` fields. Omitting it or passing `{}` has the same effect as `true`. To restore the previous bracket format, pass `showDefault: { prefix: " [", suffix: "]" }`.

The `showChoices` option accepts `false` to hide choices, `true` to show up to eight values, or an object with `prefix`, `suffix`, `label`, and `maxItems` fields. An empty object uses the same settings as `true`: ` (choices: …)` with a limit of eight values. Omitting `showChoices` still shows all choices, as before. Set `maxItems: Infinity` to show all values when passing an object. A `maxItems` value below `1` causes a `RangeError`. The limit counts structured choice values. Plain text is not split on commas.

These options work with `formatDocPageAsMan()` and all three `generateManPage*()` functions, for both parser and program inputs. They apply to entries in the main documentation and in explicit environment, files, and exit-status sections. Unspecified object fields use the man formatter's defaults; empty strings are used as written. Custom strings are escaped as literal text for roff.

The option types are shared with the regular help formatter, whose default settings are unchanged. The help formatter hides defaults and choices unless requested, and its `showDefault: true` still uses `[value]`. To give help and man pages the same annotations, pass explicit settings to both:

```ts
import type { DocPage } from "@optique/core/doc";
declare const page: DocPage;
import { formatDocPage } from "@optique/core/doc";
import { formatDocPageAsMan } from "@optique/man";

const displayOptions = {
  showDefault: { prefix: " (default: ", suffix: ")" },
  showChoices: { maxItems: Infinity },
};

const help = formatDocPage("app", page, displayOptions);
const manPage = formatDocPageAsMan(page, {
  name: "app",
  section: 1,
  ...displayOptions,
});
```

## Complete example

Here's a more complete example showing all available options:

```ts
import { object, or, merge } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { option, command, constant } from "@optique/core/primitives";
import { string, choice } from "@optique/core/valueparser";
import { generateManPage } from "@optique/man";

const globalOptions = object({
  config: option("-c", "--config", string(), {
    description: message`Path to configuration file.`,
  }),
  verbose: option("-v", "--verbose", {
    description: message`Enable verbose output.`,
  }),
});

const buildCmd = command(
  "build",
  object({
    mode: constant("build" as const),
    target: option("--target", choice(["dev", "prod"]), {
      description: message`Build target environment.`,
    }),
  }),
  {
    description: message`Build the project.`,
  },
);

const testCmd = command(
  "test",
  object({
    mode: constant("test" as const),
    watch: option("-w", "--watch", {
      description: message`Watch mode for continuous testing.`,
    }),
  }),
  {
    description: message`Run tests.`,
  },
);

const parser = merge(globalOptions, or(buildCmd, testCmd));

const manPage = generateManPage(parser, {
  name: "myapp",
  section: 1,
  date: new Date(2026, 0, 22),
  version: "2.0.0",
  manual: "MyApp Manual",
  author: message`Jane Developer <jane@example.com>`,
  seeAlso: [
    { name: "git", section: 1 },
    { name: "npm", section: 1 },
  ],
  bugs: message`Report bugs at https://github.com/example/myapp/issues`,
});
```

## Generated man page structure

The generated man page follows the standard structure:

### Header

The header line contains the program name, section number, date, source, and manual title:

```
.TH MYAPP 1 "January 2026" "MyApp 2.0.0" "MyApp Manual"
```

### NAME section

Shows the program name and brief description:

```
.SH NAME
myapp \- A powerful project management tool
```

### SYNOPSIS section

Shows the usage pattern derived from your parser:

```
.SH SYNOPSIS
.B myapp
[\fB\-c\fR \fICONFIG\fR]
[\fB\-v\fR]
.I COMMAND
```

### DESCRIPTION section

If your parser has a description, it appears here. For commands with subcommands, the available commands are listed.

### OPTIONS section

Lists all options with their descriptions:

```
.SH OPTIONS
.TP
\fB\-c\fR, \fB\-\-config\fR \fICONFIG\fR
Path to configuration file
.TP
\fB\-v\fR, \fB\-\-verbose\fR
Enable verbose output
```

### COMMANDS section

For parsers with subcommands, lists each command:

```
.SH COMMANDS
.TP
\fBbuild\fR
Build the project
.TP
\fBtest\fR
Run tests
```

## Command alias documentation

_This feature is available since Optique 1.4.0._

Command [aliases](#command-aliases) are left out of man pages by default. Pass `showAliases` to `generateManPage()`, `generateManPageSync()`, `generateManPageAsync()`, or `formatDocPageAsMan()` to document them next to each command:

```ts
import { object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { command } from "@optique/core/primitives";
import { generateManPage } from "@optique/man";

const parser = or(
  command("install", object({}), {
    aliases: ["i", "add"],
    description: message`Install a package.`,
  }),
  command("remove", object({}), {
    description: message`Remove a package.`,
  }),
);

const manPage = generateManPage(parser, {
  name: "pkg",
  section: 1,
  showAliases: true,
});
```

This renders the _install_ entry as `Install a package. (aliases: i, add)`. Like the help option, `showAliases` also accepts `prefix`, `suffix`, and `label` to customize the annotation, and a command's own `showAliases` option takes precedence over it.

## Environment documentation

_This feature is available since Optique 1.4.0._

Pass `showEnvironment` to `generateManPage()`, `generateManPageSync()`, `generateManPageAsync()`, or `formatDocPageAsMan()` to document environment bindings from `bindEnv()`:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";
import { bindEnv, createEnvContext } from "@optique/env";
import { generateManPage } from "@optique/man";

const context = createEnvContext({ prefix: "APP_" });
const parser = object({
  port: bindEnv(option("--port", integer()), {
    context,
    key: "PORT",
    parser: integer(),
    default: 3000,
  }),
});

const manPage = generateManPage(parser, {
  name: "server",
  section: 1,
  showEnvironment: { placement: "section" },
});
```

`true` or `{}` adds inline `[env: APP_PORT]` annotations. Use `{ placement: "section" }` for an ENVIRONMENT section or `{ placement: "both" }` for both forms. The default is no automatic output. Variable names are documented without reading their current values for this metadata. Generating the names does not require registering an env context.

`sectionTitle` customizes an automatic section's heading, converted to uppercase like other man page headings. For example, `{ placement: "section", sectionTitle: "Environment variables" }` produces ENVIRONMENT VARIABLES. The automatic section comes after ordinary sections, before FILES, EXIT STATUS, and EXAMPLES.

An explicit `environment: DocSection` always takes precedence over the automatic section. Its existing behavior is unchanged: it uses the ENVIRONMENT heading regardless of its `title`, and it is still printed when `showEnvironment` is omitted, `false`, or inline-only. An empty manual section (`environment: { entries: [] }`) suppresses automatic section output. Inline annotations remain available. `sectionTitle` applies only to automatic sections; the sections are never merged.

The automatic section combines independent bindings with names from visible CLI entries on the current page. With `true`/`inline`, an ENVIRONMENT section still lists env-only names without visible CLI references; names shared with visible CLI entries stay inline. `section`/`both` includes all collected names. Explicit purposes render without value quotes; defaults and choices are not copied from CLI entries. A binding without a purpose still gets a name-only entry.

Existing manually supplied sections retain their own quoting and filtering behavior and also take precedence over the fallback ENVIRONMENT section. The env integration guide describes the metadata and `deriveEnvironmentSection()` helper for custom renderers.

## Async parsers

For parsers that use async value parsers (like those from _@optique/git_), use `generateManPageAsync()`:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { generateManPageAsync } from "@optique/man";

// Example with an async parser
const parser = object({
  name: option("--name", string()),
});

const manPage = await generateManPageAsync(parser, {
  name: "myapp",
  section: 1,
});
```

## Integration patterns

### Writing to a file

Man pages are typically installed in system directories like _/usr/local/share/man/man1/_:

```ts
import { writeFileSync } from "node:fs";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { generateManPage } from "@optique/man";

const parser = object({
  name: option("--name", string()),
});

const manPage = generateManPage(parser, {
  name: "myapp",
  section: 1,
});

writeFileSync("myapp.1", manPage);
```

### Build-time generation

You can generate man pages as part of your build process:

```ts
import { writeFileSync, mkdirSync } from "node:fs";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { generateManPage } from "@optique/man";

const parser = object({
  name: option("--name", string()),
});

mkdirSync("dist/man", { recursive: true });

const manPage = generateManPage(parser, {
  name: "myapp",
  section: 1,
  date: new Date(),
  version: process.env.npm_package_version,
});

writeFileSync("dist/man/myapp.1", manPage);
```

### Runtime generation via subcommand

You can add a `man` subcommand to generate man pages on demand:

```ts
import { object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";
import { generateManPage } from "@optique/man";

const mainCmd = command(
  "main",
  object({
    mode: constant("main" as const),
    name: option("--name", string()),
  }),
  { description: message`Main functionality.` },
);

const manCmd = command("man", object({ mode: constant("man" as const) }), {
  description: message`Generate man page.`,
});

const parser = or(mainCmd, manCmd);

const result = run(parser);

if (result.mode === "man") {
  const manPage = generateManPage(parser, {
    name: "myapp",
    section: 1,
  });
  console.log(manPage);
}
```

## Roff formatting

The _@optique/man_ package also exports low-level functions for working with roff format if you need more control:

`escapeRoff(text)` : Escapes special roff characters in text (backslashes, line-initial `.` and `'`).

`escapeHyphens(text)` : Escapes hyphens to `\-` for option names, ensuring they render correctly and are copyable.

`formatMessageAsRoff(message)` : Converts an Optique `Message` to roff markup, with proper formatting for option names (bold), metavars (italic), and other components.

`formatDocPageAsMan(docPage, options)` : Converts a `DocPage` object to a complete man page. This is the mid-level API used by `generateManPage()`.

## Viewing generated man pages

To preview a generated man page:

```bash
# Generate and view directly
myapp man | man -l -

# Or save and view
myapp man > myapp.1
man ./myapp.1

# View with groff (shows raw output)
groff -man -Tutf8 myapp.1
```

## CLI tool

_This feature is available since Optique 0.10.0._

The _@optique/man_ package includes a CLI tool called `optique-man` for generating man pages from TypeScript or JavaScript files that export a `Program` or `Parser`.

After installation, you can use `optique-man` directly from the command line.

### Basic usage

```bash
# Generate man page from a file with a default export
optique-man ./src/cli.ts -s 1

# Use a named export instead of default
optique-man ./src/cli.ts -s 1 -e myProgram

# Write output to a file
optique-man ./src/cli.ts -s 1 -o myapp.1
```

### Options

`FILE` (required) : Path to a TypeScript or JavaScript file that exports a `Program` or `Parser`.

`-s`, `--section` (required) : Man page section number (1–8). Section 1 is for user commands.

`-e`, `--export` : Name of the export to use. Defaults to the default export.

`-o`, `--output` : Output file path. If not specified, output goes to stdout.

`--name` : Override the program name in the man page header.

`--date` : Override the date in the man page footer.

`--version-string` : Override the version string in the footer.

`--manual` : Override the manual title in the header.

#### Environment and alias flags

_This feature is available since Optique 1.4.0._

`--show-environment` : Display declared environment bindings using `inline`, `section`, or `both`. Omitted by default. For example:

    ```bash
    optique-man ./src/cli.ts -s 1 --show-environment section
    ```

`--show-aliases` : Document command aliases next to their commands, as in `(aliases: i, add)`. Omitted by default.

### TypeScript support

The CLI tool can load TypeScript files directly:

- _Deno_: Native TypeScript support.
- _Bun_: Native TypeScript support.
- _Node.js 25.2.0+_: Native type stripping enabled by default.
- _Node.js < 25.2.0_: Requires `tsx` to be installed (`npm install -D tsx`).

### Build integration

You can integrate `optique-man` into your build process:

```json
{
  "scripts": {
    "build:man": "optique-man ./src/cli.ts -s 1 -o dist/myapp.1"
  }
}
```

```json
{
  "tasks": {
    "build:man": "deno run --allow-read --allow-write jsr:@optique/man/cli ./src/cli.ts -s 1 -o dist/myapp.1"
  }
}
```

# Markdown command references

_This API is available since Optique 1.4.0._

Import `formatCommandReference()` from _@optique/man/markdown_ to produce one file containing a linked contents list and a section for each command. It accepts existing [`DocPage`](#runners-and-execution) data with explicit canonical paths. The renderer is a separate entry point and adds no Markdown dependency to ordinary parser or runner imports.

```ts
import { message } from "@optique/core/message";
import { formatCommandReference } from "@optique/man/markdown";

const reference = formatCommandReference(
  [
    {
      path: [],
      page: {
        sections: [
          {
            title: "Commands",
            entries: [{ term: { type: "command", name: "serve" } }],
          },
        ],
      },
    },
    {
      path: ["serve"],
      aliases: ["s"],
      page: {
        usage: [
          { type: "command", name: "serve" },
          {
            type: "optional",
            terms: [
              {
                type: "option",
                names: ["--port"],
                metavar: "PORT",
              },
            ],
          },
        ],
        sections: [
          {
            entries: [
              {
                term: { type: "option", names: ["--port"], metavar: "PORT" },
                description: message`Port to listen on.`,
                default: message`8080`,
              },
            ],
          },
        ],
      },
    },
  ],
  {
    name: "myapp",
    showAliases: true,
    coverage: {
      commands: "all-visible",
      help: "excluded",
      version: "excluded",
      completion: "excluded",
    },
  },
);
```

`path: []` identifies the root page. Other paths contain canonical command names, excluding the executable name and positional values. A page's `usage` already includes its command tokens. The renderer adds the executable name once; it does not prepend the path again. If a shared option applies to a descendant command, include it in that command's supplied page.

Supplied entries keep their order. A duplicate path throws `TypeError`, as does an alias that resolves to two different commands under one parent. Different parents can each have a child named `get`. Entry-level aliases and visibility are authoritative when a parent page lists that command. `hiddenAliases` never appear in the output, but participate in collision checks.

Descriptions, grouped inputs, defaults, choices, examples, and declared environment names are rendered where present. A formatted default is _documentation text_, not an evaluated or machine-readable default value. Environment names do not cause variables to be read.

## Declaring coverage

Every artifact prints its _author-declared_ coverage. `commands: "all-visible"` asserts that all visible commands in the declared scope have pages. The renderer checks supplied prefixes and visible command-list references, but it cannot discover commands omitted from every page. Use `"partial"` to retain output with a visible report of missing referenced pages.

The three runner fields declare whether all configured forms of help, version, and completion within that scope are documented. `"excluded"` prints “not documented here (if configured).” The original parser does not include every runner-added input. To declare `"included"`, supply their option entries and pages for configured command forms yourself. Match the application's configured names, aliases, arguments, and visibility; the renderer does not inspect runner configuration.

The [runnable reference fixture] supplies `--help`, `--version`, and `completion SHELL [ARG...]` for its runner configuration. It also includes the application's `docs` command. Its maintained argument examples and build/runtime outputs are tested on Deno, Node.js, and Bun.

[runnable reference fixture]: https://github.com/dahlia/optique/tree/main/packages/man/test/fixtures/markdown-reference

## Collecting supported definitions

For supported built-in definitions, the optional _@optique/core/doc-pages_ entry point constructs pages from core-owned metadata without parsing arguments:

```ts
import { or } from "@optique/core/constructs";
import { collectDocPages } from "@optique/core/doc-pages";
import { withDefault } from "@optique/core/modifiers";
import { command, option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { formatCommandReference } from "@optique/man/markdown";

const parser = or(
  command("serve", withDefault(option("--port", integer()), 8080)),
  command("inspect", option("--name", string())),
);
const collected = collectDocPages(parser);
const reference = formatCommandReference(collected.entries, {
  name: "myapp",
  coverage: {
    commands: "all-visible",
    help: "excluded",
    version: "excluded",
    completion: "excluded",
  },
});
```

The supported constructor list is `command()`, `or()`, `object()`, `seq()`, `option()`, `flag()`, `argument()`, `optional()`, `multiple()`, and `withDefault()`. Static value metadata is available for `string()`, `integer()`, and `choice()`. Other wrappers and custom parsers are opaque. Custom value parsers retain only their enclosing primitive's names, description, and metavariable captured during construction; their methods and getters are not consulted during collection.

Collection does not call `parse()`, `complete()`, documentation methods, normalization, validation, suggestion providers, or source resolvers. It does not invoke handlers, lifecycle hooks, prompts, keyring access, network clients, or environment/configuration loaders. Definitions may be synchronous or asynchronous without resolving their runtime values.

Function defaults are omitted unless `withDefault()` supplies a documentation `message`. This differs from ordinary help, which can evaluate a default thunk. Static defaults use built-in formatting captured at construction. Defaults that require normalization or unsupported formatting are omitted and reported. Supply a documentation message when that omission is unsuitable.

A command after a required positional prefix keeps the prefix in its usage, while its path contains only command tokens. Use `seq()` for ordered input; `tuple()` and other unlisted constructors are outside this collector's scope. Usage overrides affect presentation, not traversal. A functional `usageLine` requires a supplied static page usage; it is never called by collection.

### Unsupported scopes and authored pages

Strict collection is the default. `DocPageCollectionError.result` contains the partial pages and explicit unresolved scopes. Set `strict: false` to inspect those pages and reports without throwing. A functional usage override leaves that page's synopsis absent in partial output; report that omission when publishing a partial reference rather than calling it complete. Pass the result's `unresolved` array to the renderer's `unresolved` option with `commands: "partial"` to include those omissions in the artifact.

```ts
import type { DocPage } from "@optique/core/doc";
import { collectDocPages } from "@optique/core/doc-pages";
import type { Parser } from "@optique/core/parser";

declare const parser: Parser<"async", unknown, unknown>;
declare const rootPage: DocPage;
declare const childPage: DocPage;
const collected = collectDocPages(parser, {
  entries: [
    { path: [], page: rootPage, coverage: "subtree" },
    { path: ["custom"], page: childPage },
  ],
});
```

A supplied page replaces the automatic page at its exact path. Default `coverage: "page"` resolves omissions in that page; it does not cover an opaque subtree. `"subtree"` is the author's assertion that pages for all visible descendants were supplied too. An opaque node's children cannot be enumerated, so this assertion is not independently verified. Known incomplete descendant pages still need authored replacements. Visible child references and supplied prefixes still need matching pages. If several branches have the same canonical path, supply authored pages. Positional values do not become command path segments. A sequence with multiple children that contain commands reports `ambiguous-command-path`; supply authored pages for that scope.

The collector reports the visible enclosing scope and reason for each unsupported node. Documentation-hidden branches are skipped before these checks. A supplied static usage is still required for each known functional usage override; a broad subtree assertion does not evaluate or replace that function.

See the [bounded prototype evidence] for the fixed fixture and callback checks. This collector exports pages, not a versioned grammar schema or a custom inspection protocol.

[bounded prototype evidence]: https://github.com/dahlia/optique/tree/main/packages/man/test/prototypes/markdown-collection

## Build and runtime entry points

Keep definitions and authored pages in modules that start no application work. A build script can import those pages and write the artifact:

```ts
import { writeFileSync } from "node:fs";
import type { MarkdownCommandEntry } from "@optique/man/markdown";
import { formatCommandReference } from "@optique/man/markdown";

declare const pages: readonly MarkdownCommandEntry[];
writeFileSync(
  "REFERENCE.md",
  formatCommandReference(pages, {
    name: "myapp",
    coverage: {
      commands: "all-visible",
      help: "excluded",
      version: "excluded",
      completion: "excluded",
    },
  }),
);
```

Applications choose their own `docs` command or `--docs` option. The runnable fixture parses its own `docs` command, then dynamically imports the renderer and authored pages in that branch. Its ordinary command path prints parsed example data; it starts no server and changes no settings. The fixture's _build.ts_ writes a file, while running _cli.ts_ with `docs` writes the same bytes to stdout.

```bash
mise deps
mise build
mise exec -- node packages/man/test/fixtures/markdown-reference/build.ts REFERENCE.md
mise exec -- node packages/man/test/fixtures/markdown-reference/cli.ts docs > REFERENCE.md
```

Optique does not sandbox module imports or construction of supplied pages. `getDocPageSync()`/`getDocPageAsync()` can parse navigation arguments, evaluate defaults, and call custom documentation/formatting methods. If you use them to construct explicit entries, those effects occur in application code before the renderer receives the pages. Filesystem discovery also imports command modules, whose top-level code may have effects. Export dedicated definitions/pages without executable startup code.

## Visibility, formatting, and anchors

The `hidden` values `true`, `"doc"`, and `"help"` hide sections and contents entries, including supplied descendants of hidden parents. `"usage"` hides synopsis terms only; those commands still have linked sections. A collected command page keeps its selected command tokens in the synopsis, matching contextual help. A `"doc"`-hidden command may remain in a parent's code-formatted synopsis without a section link. `showUsage` overrides a page's `showUsage`; otherwise the page setting applies. Alias display uses a command-list `DocEntry.showAliases` first, then the target entry's `showAliases`, then the renderer option. Hidden aliases are always omitted.

Messages are escaped documentation text. Untrusted Markdown, HTML, link syntax, backticks, and fence delimiters cannot add structure. URL message terms render as inert code. A consumer may linkify bare web or email text according to its own Markdown settings. Output has no timestamps or locale-dependent ordering.

Each explicit anchor is `optique-command.` followed by the lowercase hexadecimal UTF-8 bytes of `JSON.stringify(path)`. Distinct valid paths have distinct IDs, including paths that share a leaf name or contain delimiters. The dot keeps these IDs separate from GitHub/VitePress heading slugs. Generated internal links use owned HTML so VitePress preserves their exact destinations. Consumers must allow raw HTML for these anchors and links; the full canonical headings remain readable in consumers that strip HTML. Code spans and synopsis fences use context-sized delimiters.

# Command discovery

Optique's core command combinators work well when the whole command tree fits comfortably in one module. Larger applications often want a file layout where each command owns its parser, metadata, and handler. The _@optique/discover_ package provides that layer: it scans a command directory, imports command modules, builds a nested parser tree, and dispatches to the matched command handler.

The package is named _@optique/discover_ because its main job is command module discovery. The alternative name _@optique/program_ would overlap with `@optique/core/program`, which already provides parser-and-metadata objects for man pages and runner integration.

> [!WARNING] Command discovery is a runtime feature, not a static registry. It reads the command directory and imports matching modules dynamically, so bundlers cannot reliably see which command files are used. If your CLI depends on tree shaking, static bundling, or single-file executable packaging, use `commandsFromModules()` with a static module map, or import command modules manually and pass them to `runProgram()` with `commands`.

## Command modules

A command module default-exports a value created with `defineCommand()`. The parser describes the command-specific arguments and options, `metadata` sets command aliases and controls help and completion output, and `handler` receives the parsed value.

```ts
import { defineCommand } from "@optique/discover/command";
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

export default defineCommand({
  parser: object({
    name: option("--name", string()),
  }),
  metadata: {
    brief: message`Add a user.`,
  },
  handler(value) {
    console.log(`Adding ${value.name}.`);
  },
});
```

`defineCommand()` preserves the parser's inferred value type for `handler`. If you change the parser, TypeScript checks the handler against the new shape. When commands are passed manually to `runProgram()`, add a `path` field to the command definition. File-based discovery can omit `path`; if it is present, it must match the path derived from the file name. An empty path (`[]`) defines the root command when commands are passed manually.

### Command aliases

Set `metadata.aliases` to accept alternative names for a command:

```ts
import { object } from "@optique/core/constructs";
import { defineCommand, runProgram } from "@optique/discover";

const buildCommand = defineCommand({
  path: ["build"],
  metadata: { aliases: ["b", "compile"] },
  parser: object({}),
  handler() {
    console.log("Building.");
  },
});

await runProgram({
  commands: [buildCommand],
  metadata: { name: "admin" },
});
```

`admin build`, `admin b`, and `admin compile` invoke the same handler. The resolved invocation path remains `["build"]`, including when an alias is used.

The `path` array describes a command hierarchy, not a list of alternative names: `path: ["a", "b"]` defines the nested command `a b`. `metadata.aliases` supplies alternative names for the final segment, so adding `aliases: ["c"]` to that command also accepts `a c`, not `c` on its own.

File-based discovery accepts the same `metadata.aliases` setting. In _commands/build.ts_, define and default-export `buildCommand` without calling `runProgram()` in that file. Omit `path` or keep `path: ["build"]`. No duplicate _b.ts_ or _compile.ts_ files are needed.

Command aliases are accepted during parsing and suggested by shell completion, while help and usage show only the canonical name by default. See [command aliases](#command-aliases) for the shared behavior and name collision rules.

#### Showing aliases in help

_This feature is available since Optique 1.4.0._

Set `metadata.showAliases` to show a command's aliases in help command lists. For example, _commands/build.ts_ can export:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { defineCommand } from "@optique/discover";

export default defineCommand({
  metadata: {
    aliases: ["b", "compile"],
    showAliases: true,
    brief: message`Build the project.`,
  },
  parser: object({}),
  handler() {
    console.log("Building.");
  },
});
```

Its help entry includes an annotation:

```text
  build                       Build the project. (aliases: b, compile)
```

To show aliases for all commands by default, set `showAliases` on `runProgram()` instead:

```ts
import { runProgram } from "@optique/discover";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: { name: "admin" },
  showAliases: true,
});
```

A command's `metadata.showAliases` takes precedence over the program setting. Set it to `false` to hide that command's aliases even when the program shows the others. The command setting applies only to its own entry, not to its subcommands. Usage lines always show canonical command names.

These settings control help display, not which names can be invoked. `metadata.aliases` works without `showAliases`, including in Optique 1.3. See [alias display](#alias-display) for custom annotation formatting.

## Running a discovered program

Point `runProgram()` at a command directory and provide root program metadata:

```ts
import { runProgram } from "@optique/discover";
import { message } from "@optique/core/message";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: {
    name: "admin",
    version: "1.0.0",
    brief: message`Administrative command-line tools.`,
  },
});
```

With this file layout:

```text
commands/
  index.ts
  build.ts
  user/
    index.ts
    add.ts
    remove.ts
```

the discovered command paths are:

```bash
admin
admin build
admin user
admin user add
admin user remove
```

`runProgram()` uses _@optique/run_ internally. Help and shell completion are enabled in both command and option forms by default, and version output is enabled when `metadata.version` is present:

```bash
admin --help
admin help
admin --version
admin completion bash
admin --completion bash
```

When a root command is present, the first token selects a registered command if it matches that command's name or an alias, even if its arguments are invalid. If no registered command matches, enabled meta command names and aliases take precedence over root arguments. Root help still includes the root command's options and positional arguments. Use `admin ./help` or `admin -- help` to pass `help` as a root argument. This precedence applies to `runProgram()`; `createProgramParser()` retains the ordinary parser combinator rules.

Use a [default command](#default-command) if the root action should also have a name users can invoke as a subcommand.

### Default command

_This feature is available since Optique 1.4.0._

Set `defaultCommand` on `runProgram()` to run a command when the first token does not match a registered command or an enabled help, version, or completion entry point. The default need not be registered. To let users invoke it by name as well, pass the same definition in `commands`.

```ts
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand, runProgram } from "@optique/discover";

const run = defineCommand({
  path: ["run"],
  parser: argument(string({ metavar: "SOURCE" })),
  handler(source) {
    console.log(source);
  },
});

await runProgram({
  commands: [run],
  defaultCommand: run,
  metadata: { name: "app" },
});
```

`app SOURCE` and `app run SOURCE` both invoke `run`. For file-based discovery, set `default: true` in `defineCommand()`. This works for named commands and for the root command in _commands/index.ts_. Configure at most one default. If you set both `defaultCommand` and `default: true`, they must refer to the same definition. A default cannot coexist with a separate root command.

You can also pass an explicit `defaultCommand` with an empty discovery directory. Without an explicit default, an empty directory is still an error.

With a registered `build` command, `app build` selects that command even when its arguments are invalid. `app ./build` and `app -- build` pass the value to the default. An ordinary option in the first position also selects the default; `app --module build` never searches ahead for a command name. Later meta options still follow the runner's parser-aware rules.

Root help includes the default command's arguments and options. Root shell completion can suggest its positional values alongside command names. Lifecycle hooks receive the registered path for both forms of a named default, or `[]` if the default has no registration. Neither default declaration changes the behavior of `createProgramParser()`.

### Customizing runner options

`runProgram()` accepts the same option shapes as `run()` for help, version, and shell completion:

```ts
import { runProgram } from "@optique/discover";
import { message } from "@optique/core/message";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: {
    name: "admin",
    brief: message`Administrative command-line tools.`,
  },
  help: { option: true },
  usageLine: [{ type: "ellipsis" }],
  commandList: "top-level",
  version: false,
  completion: false,
});
```

`usageLine: [{ type: "ellipsis" }]` keeps a compact `Usage: admin ...` synopsis for a large command tree. Use `showUsage: false` instead when root help should omit the synopsis entirely. Both settings also apply when `aboveError: "help"` renders full help above a root parse error. Pass `commandList: "top-level"` when the root command menu should list only first-level command groups and let users drill down with `<command> --help`.

### Usage visibility for subcommands

_This feature is available since Optique 1.4.0._

A subcommand definition's `metadata.showUsage` overrides the runner default. Child commands inherit the nearest explicit ancestor setting and can override it with `true` or `false`. A namespace created implicitly from a descendant's path does not inherit that descendant's setting. Root help uses `runProgram()`'s `showUsage` option.

### Help for bare command groups

_This API is available since Optique 1.4.0._

`help.bareGroup` can show help when the input contains only a command group path. A group is any command path with children, including the root. The default, `"never"`, leaves parsing and handler dispatch unchanged.

```ts
import { runProgram } from "@optique/discover";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: { name: "admin" },
  help: { bareGroup: "always" },
});
```

With `user add` and `user remove` commands, `admin` shows root help and `admin user` shows the group's help. `"namespace"` limits this behavior to groups without their own command definition. At the root, `"namespace"` shows help only if there is neither a root command nor a default command. `"always"` also shows help for groups with handlers instead of running those handlers, even if their parsers would require an argument.

Automatic help exits with code 0 and uses the same output settings as explicit help. It skips execution hooks and second-pass source resolution. Leaf commands, unknown paths, and inputs containing options, positional arguments, or `--` retain normal parsing. Command aliases work as they do with explicit help.

When a help object omits both `command` and `option`, both entry points are enabled. To expose only the help command, use `help: { command: true, bareGroup: "always" }`; custom help names work too. `help: false` disables built-in help and cannot carry a bare-group policy. The policy works with file discovery, module maps, and statically registered commands.

## Running with static module maps

Bundlers often provide a static module map API for glob imports. For example, Vite and Rollup-based toolchains can statically see `import.meta.glob()` when the pattern is literal. `commandsFromModules()` turns that module map into the same command entries that file-system discovery would have produced:

```ts
declare global {
  interface ImportMeta {
    glob(pattern: string, options: { readonly eager: true }): Record<string, unknown>;
  }
}
import { message } from "@optique/core/message";
import { commandsFromModules, runProgram } from "@optique/discover";

const modules = import.meta.glob("./commands/**/*.ts", { eager: true });

await runProgram({
  commands: commandsFromModules(modules, {
    base: "./commands",
    extensions: [".ts"],
  }),
  metadata: {
    name: "admin",
    version: "1.0.0",
    brief: message`Administrative command-line tools.`,
  },
});
```

Each module value must expose a default export created with `defineCommand()`. The module map key is treated like a file path relative to `base`, so _./commands/user/add.ts_ becomes `user add`. Entry files keep the same meaning as runtime discovery: _./commands/index.ts_ defines the root command, and _./commands/user/index.ts_ defines `user`.

Pass `extensions` when the module map keys keep source file suffixes such as _.ts_ after bundling. Compound suffixes are matched with the same precedence as dynamic discovery, and TypeScript declaration files such as _.d.ts_, _.d.mts_, and _.d.cts_ are ignored.

The returned entries can also be passed to `createProgramParser()` when you want to build the parser directly instead of using `runProgram()`.

## Generating static module maps

If your toolchain does not provide an eager glob API, or you do not want to maintain the static module map by hand, use the `optique-discover` command to generate a TypeScript module:

```bash
optique-discover ./commands --output ./commands.generated.ts --extension .ts
```

The generated module imports every command file and exports the `commandsFromModules()` result as its default export:

```ts
// biome-ignore-all lint: generated file
// biome-ignore-all format: generated file
// Generated by optique-discover. Do not edit.
/* eslint-disable */
// @ts-nocheck
// deno-lint-ignore-file
// deno-fmt-ignore-file

import { commandsFromModules } from "@optique/discover";
import * as cmd0 from "./commands/build.ts";
import * as cmd1 from "./commands/user/add.ts";

export default commandsFromModules(
  {
    "./commands/build.ts": cmd0,
    "./commands/user/add.ts": cmd1,
  },
  {
    base: "./commands",
    extensions: [".ts"],
  },
);
```

Use that generated module from your CLI entry point:

```ts
import { message } from "@optique/core/message";
import { runProgram } from "@optique/discover";
import commands from "./commands.generated.ts";

await runProgram({
  commands,
  metadata: {
    name: "admin",
    version: "1.0.0",
    brief: message`Administrative command-line tools.`,
  },
});
```

Pass `--watch` during development to regenerate when command files are added, removed, or renamed:

```bash
optique-discover ./commands --output ./commands.generated.ts \
  --extension .ts --watch
```

Watch mode tracks the command file set, not file contents. Editing a command module does not rewrite the generated module because the module map has not changed.

Generated modules include a fixed header with lint, formatter, TypeScript check suppression, and machine-owned marker comments for tools that support file-level comments. Biome suppressions appear first because Biome expects file-level suppressions at the beginning of the file. The module map imports command files as static TypeScript specifier strings, but command module exports are still validated at runtime by `commandsFromModules()`.

Prettier and Oxfmt do not have a portable TypeScript file-level suppression comment that `optique-discover` can emit by default. Exclude the generated module through formatter configuration instead, such as _.prettierignore_ or Oxfmt ignore paths.

## Running manually imported commands

For a small static command registry, or when you want to assign command paths manually, import modules yourself and pass commands as `commands`. Each command declares its own path:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand, runProgram } from "@optique/discover";

const build = defineCommand({
  path: ["build"],
  parser: object({
    target: withDefault(option("--target", string()), "app"),
  }),
  metadata: {
    brief: message`Build the project.`,
  },
  handler(value) {
    console.log(`Building ${value.target}.`);
  },
});

await runProgram({
  commands: [build],
  metadata: {
    name: "admin",
    version: "1.0.0",
    brief: message`Administrative command-line tools.`,
  },
});
```

`commands` and `dir` are mutually exclusive. Use `commands` when static imports matter; use `dir` when the runtime file layout is the command registry. Prefer `commandsFromModules()` when you want to keep deriving paths from a command directory layout.

## Lifecycle hooks

_This API is available since Optique 1.2.0._

`runProgram()` normally dispatches straight to the matched command's handler. A `hooks` option wraps every handler with `beforeEach`, `afterEach`, and `onError`, so cross-cutting concerns such as log scopes, tracing spans, lazy resource setup, and failure reporting can live in one place instead of inside every command. Hooks are opt-in: a `runProgram()` call without them behaves exactly as before.

```ts
import { runProgram } from "@optique/discover";

interface HookResource {
  readonly label: string;
  readonly startedAt: number;
}

await runProgram<HookResource>({
  dir: new URL("./commands/", import.meta.url),
  metadata: { name: "admin", version: "1.0.0" },
  hooks: {
    beforeEach({ path }) {
      const label = path.length > 0 ? path.join(" ") : "admin";
      return { resource: { label, startedAt: Date.now() } };
    },
    afterEach(context) {
      const resource = context.resource;
      if (resource == null) return;
      const { label, startedAt } = resource;
      console.log(`${label} finished in ${Date.now() - startedAt}ms.`);
    },
    onError(_context, error) {
      console.error("Handler failed:", error);
    },
  },
});
```

`beforeEach` receives the invocation: the matched command, its resolved command `path` (always populated, even when a discovered command omits an explicit `path`), the parsed value, and the handler. It returns a context object whose `resource` is threaded forward to the handler's second parameter and to `afterEach`/`onError`, so handlers and later hooks reach the resource without global state. Each hook may be synchronous or return a promise; `runProgram()` awaits it.

The type argument to `runProgram()` checks the resource returned by `beforeEach` and exposes the same type to the later hooks. The `resource` property remains optional because `beforeEach` may return `null` or `void`. For statically registered commands, it also checks handlers that receive the program-level context; a command whose own `beforeEach` replaces that context keeps its independently inferred resource type. File-discovered command handlers live in separate modules, so annotate their second parameter with `ProgramHookContext<HookResource>` when they consume the same program-level resource.

Hooks can also be attached to a single command through `defineCommand({ hooks })` for a per-command preflight. Command-level hooks nest inside the program-level ones, and teardown unwinds in reverse:

```mermaid
flowchart TB
  pb["program.beforeEach"] --> cb["command.beforeEach"] --> h["handler"]
  h -- success --> ca["command.afterEach"] --> pa["program.afterEach"]
  h -- failure --> ce["command.onError"] --> pe["program.onError"]
```

A _parse error_, such as a missing option or an invalid value, is handled by _@optique/run_'s error display before any handler or hook runs; `beforeEach` does not fire for it. A _handler error_, anything the handler, `beforeEach`, or `afterEach` throws or rejects, is passed to `onError`. `onError` observes and cleans up but does not swallow the error: `runProgram()` re-throws it afterward, so process exit codes are unchanged.

For a worked example with LogTape scopes and tracing spans, plus a per-command preflight, see the [program-level lifecycle hooks recipe](#program-level-lifecycle-hooks) in the cookbook.

## Testing a discovered program

`captureProgramRun()` from _@optique/testing/discover_ runs `runProgram()` with its output and exit code captured, covering discovery, lifecycle hooks, and handler dispatch without touching process streams. Output that a handler writes directly through `console.log()` or `print()` bypasses that capture, so assert on it with the child-process layer instead: `createCliRunner()` from _@optique/testing/cli_. See [_Testing_](#testing) for both helpers.

## File names and extensions

The relative file path becomes the command path after removing the configured suffix. `commandsFromModules()` applies the same rule to module map keys after stripping its `base` option. Compound suffixes are supported, so _user/add.cmd.ts_ can become `user add` when _.cmd.ts_ is listed before _.ts_.

By default, an entry file named _index_ maps to its containing command path:

```text
commands/
  index.ts         # admin
  stash/
    index.ts       # admin stash
    list.ts        # admin stash list
    pop.ts         # admin stash pop
```

This is useful for executable parent commands. In the example above, `admin stash` has its own parser and handler, while `admin stash list` and `admin stash pop` remain nested commands.

By default, _@optique/discover_ chooses extensions for the current runtime:

| Runtime | Default extensions                                  |
| ------- | --------------------------------------------------- |
| Deno    | _.ts_, _.mts_, _.js_, _.mjs_                        |
| Bun     | _.ts_, _.mts_, _.js_, _.mjs_                        |
| Node.js | _.js_, _.mjs_, _.cjs_, and sometimes TypeScript too |

Node.js also includes _.ts_, _.mts_, and _.cts_ when it appears to be running with native TypeScript support, a TypeScript loader such as `tsx`, `ts-node`, `tsimp`, or `jiti`, or Node's built-in type-stripping flags.

TypeScript declaration files (_.d.ts_, _.d.mts_, and _.d.cts_) and test files (_.spec._, _.test._) are ignored even when their suffix matches the configured extension list.

Pass `extensions` when you want an explicit policy:

```ts
import { runProgram } from "@optique/discover";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: { name: "admin" },
  extensions: [".cmd.ts"],
});
```

Pass `entryFileName` to use a different entry filename, such as _mod_ for a Deno-style layout:

```ts
import { runProgram } from "@optique/discover";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: { name: "admin" },
  entryFileName: "mod",
});
```

Pass `entryFileName: false` to disable entry-file handling and treat _index.ts_ as an ordinary `index` command.

> [!NOTE] Command modules are imported eagerly during startup. This keeps discovery simple and makes help, errors, and completion aware of the full command tree. Avoid side effects at module top level other than defining the command.

## Duplicate paths

Each discovered file must map to exactly one command path. Discovery rejects duplicate paths, such as _build.ts_ and _build.cmd.ts_ both becoming `build`. It also rejects duplicates introduced by entry files, such as _user.ts_ and _user/index.ts_ both becoming `user`.

A file and directory with the same name are allowed when they map to distinct command paths:

```text
commands/
  user.ts          # user
  user/
    add.ts         # user add
```

In that layout, `user` is an executable parent command and `user add` is a nested command. You can also write the parent command as _user/index.ts_ instead of _user.ts_, but not both at once unless you change `entryFileName`.

## When to use command discovery

Use _@optique/discover_ when:

- Your CLI has enough commands that a file-per-command layout is clearer
- Each command should keep its parser, help metadata, and handler together
- You want _@optique/run_ help, version, and completion behavior without manually composing the whole command tree

Use static `commands` with manually imported command modules when:

- You need tree shaking, static bundling, or single-file executable packaging, and your toolchain does not provide a static module map
- You want to assign command paths by hand instead of deriving them from module paths

Use `commandsFromModules()` with a static module map when:

- You need tree shaking, static bundling, or single-file executable packaging
- You want command modules to be visible to the bundler while keeping the file layout as the command registry

Use `optique-discover` when:

- You want a checked-in or generated static command module instead of a bundler-specific glob API
- You want watch mode to keep the generated module in sync when command files are added, removed, or renamed

Use plain _@optique/core_ and _@optique/run_ when:

- The command tree is small enough to define directly with `command()` and `or()`
- You need lazy command loading or a custom plugin registry
- You want to parse commands without coupling them to handlers

# Structured messages

Optique provides a structured message system for creating rich, well-formatted error messages and help text. Instead of plain strings, messages are composed of typed components that ensure consistent presentation and help users distinguish between different types of CLI elements like option names, user values, and metavariables.

The message system separates content from presentation—you focus on what the message should communicate, while Optique handles the formatting details. This approach ensures that all error messages and help text follow consistent conventions across your CLI application, making them easier for users to understand and for you to maintain.

## Template literal syntax

The primary way to create messages is through the `message` template literal function, which allows natural embedding of different content types:

```ts
const minPort: string = "";
const maxPort: string = "";
const actualPort: string = "";
import { message, optionName } from "@optique/core/message";

// Simple text message
const greeting = message`Welcome to the application!`;

// Message with embedded values
const error = message`Expected port between ${minPort} and ${maxPort}, got ${actualPort}.`;

// Message with CLI-specific elements
const optionError = message`Option ${optionName("--port")} requires a valid number.`;
```

## Message components

Messages can contain several types of components, each with specific semantic meaning and visual styling:

### Plain text

Regular message content that provides context and explanation. Plain text appears as normal text without any special formatting.

### Values

User-provided input that should be clearly distinguished from other text. Values are automatically styled with highlighting and quotes to make them stand out:

```ts
import { message } from "@optique/core/message";
const userInput = "invalid-port";
const errorMsg = message`Invalid port ${userInput}.`;
```

With colors (no quotes):

```text
Invalid port invalid-port.
```

Without colors (with quotes):

```text
Invalid port "invalid-port".
```

### Option names

CLI option references like `--verbose` or `-p` that should be consistently styled. Option names are displayed in italics with backticks:

```ts
import { message, optionName } from "@optique/core/message";
const helpMsg = message`Use ${optionName("--verbose")} for detailed output.`;
```

With colors (no quotes):

```text
Use --verbose for detailed output.
```

Without colors (with quotes):

```text
Use `--verbose` for detailed output.
```

For multiple option alternatives, use `optionNames` to display them with proper separation:

```ts
import { message, optionNames } from "@optique/core/message";
const helpMsg = message`Use ${optionNames(["--help", "-h", "-?"])} for usage information.`;
```

With colors (no quotes):

```text
Use --help/-h/-? for usage information.
```

Without colors (with quotes):

```text
Use `--help`/`-h`/`-?` for usage information.
```

### Metavariables

Placeholder names like `FILE` or `PORT` used in help text and error messages. Metavariables are displayed in bold to indicate they represent user input:

```ts
import { message, metavar } from "@optique/core/message";
const errorMsg = message`Expected ${metavar("NUMBER")}, got invalid input.`;
```

With colors (no quotes):

```text
Expected NUMBER, got invalid input.
```

Without colors (with quotes):

```text
Expected `NUMBER`, got invalid input.
```

### Environment variables

_Available since Optique 0.5.0._

Environment variable names that should be highlighted distinctly from other components. Environment variables are displayed in bold with underlines:

```ts
import { message, envVar } from "@optique/core/message";
const configMsg = message`Set ${envVar("API_URL")} environment variable.`;
```

With colors (no quotes):

```text
Set API_URL environment variable.
```

Without colors (with quotes):

```text
Set `API_URL` environment variable.
```

### Command-line examples

_Available since Optique 0.6.0._

Command-line snippets and examples that should be visually distinct from other message components. Command-line examples are displayed in cyan color to clearly indicate executable commands:

```ts
import { message, commandLine } from "@optique/core/message";
const helpMsg = message`Run ${commandLine("myapp --help")} to see all options.`;
```

With colors (no quotes):

```text
Run myapp --help to see all options.
```

Without colors (with quotes):

```text
Run `myapp --help` to see all options.
```

This is particularly useful for showing command examples in help text and footer sections:

```ts
import { message, commandLine } from "@optique/core/message";
const examples = message`Examples:
  ${commandLine("myapp completion bash > myapp-completion.bash")}
  ${commandLine("myapp completion zsh  > _myapp")}
  ${commandLine("myapp --config app.json --verbose")}`;
```

### URLs

_Available since Optique 0.10.0._

URLs that should be displayed as clickable hyperlinks in terminals that support [OSC 8 hyperlink sequences]. The URL can be provided as a string or a `URL` object:

```ts
import { message, url } from "@optique/core/message";
const helpMsg = message`Visit ${url("https://example.com/docs")} for more information.`;
```

With colors (no quotes), the URL becomes a clickable hyperlink in terminals that support OSC 8 (such as iTerm2, GNOME Terminal 3.26+, Windows Terminal, etc.):

```text
Visit https://example.com/docs for more information.
```

In the actual terminal, `https://example.com/docs` appears as an underlined, clickable link (the OSC 8 escape sequences are invisible).

Without colors (with quotes):

```text
Visit <https://example.com/docs> for more information.
```

The URL is validated when created. If an invalid URL string is provided, a `RangeError` is thrown:

```ts
import { url } from "@optique/core/message";
// Valid URLs
url("https://example.com");
url("http://localhost:8080");
url(new URL("https://example.com"));

// Invalid URL - throws RangeError
url("not a valid url");
```

> [!NOTE] The `link()` function is provided as an alias for `url()`. This can be useful to avoid naming conflicts when importing both the message function and the `url()` value parser from `@optique/core/valueparser`:
>
> ```ts
> import { message, link } from "@optique/core/message";
> import { url } from "@optique/core/valueparser";
> const helpMsg = message`Visit ${link("https://example.com")} for help.`;
> ```

[OSC 8 hyperlink sequences]: https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda

### Consecutive values

Consecutive values that were provided together, such as multiple arguments or repeated option values. These are displayed as a sequence with consistent formatting:

```ts
import { message, values } from "@optique/core/message";
const invalidArgs = ["file1.txt", "file2.txt", "file3.txt"];
const errorMsg = message`Invalid files: ${values(invalidArgs)}.`;
```

With colors (no quotes):

```text
Invalid files: file1.txt file2.txt file3.txt.
```

Without colors (with quotes):

```text
Invalid files: "file1.txt" "file2.txt" "file3.txt".
```

### Value sets

_Available since Optique 0.9.0._

Value sets are used for displaying a list of valid choices (such as in error messages for `choice()` value parsers) with proper locale-aware formatting. Unlike `values()` which is for consecutive user-provided values separated by spaces, `valueSet()` uses `Intl.ListFormat` to format lists according to locale conventions with appropriate conjunctions like “and” or “or”.

```ts
import { message, valueSet } from "@optique/core/message";
const choices = ["error", "warn", "info", "debug"];
const input = "invalid";

// Format as conjunction: "error", "warn", "info" and "debug"
const errorMsg = message`Invalid log level: ${input}. Valid levels: ${valueSet(choices, "")}.`;

// Format as disjunction: "error", "warn", "info" or "debug"
const altMsg = message`Expected ${valueSet(choices, { fallback: "", type: "disjunction" })}.`;
```

Each choice appears with proper formatting:

With colors:

```text
Invalid log level: invalid. Valid levels: error, warn, info and debug.
```

Without colors:

```text
Invalid log level: "invalid". Valid levels: "error", "warn", "info" and "debug".
```

You can also specify a locale for proper internationalization:

```ts
import { message, valueSet } from "@optique/core/message";
const choices = ["error", "warn", "info"];

// Korean disjunction: "error", "warn" 또는 "info"
const koreanMsg = message`${valueSet(choices, { fallback: "", locale: "ko", type: "disjunction" })} 중 하나여야 합니다.`;

// Japanese conjunction: "error"、"warn"、"info"
const japaneseMsg = message`${valueSet(choices, { fallback: "", locale: "ja" })}のいずれかを指定してください。`;
```

The `valueSet()` function requires a second parameter that specifies what to display when the values array is empty. This can be a simple fallback string (e.g., `""` or `"(none)"`) or an options object with a `fallback` field and optional formatting options:

`fallback` : The text to return when the values array is empty. An empty string produces an empty message (no output).

`locale` : The locale(s) to use for formatting. It can be a string, array of strings, `Intl.Locale` object, or array of `Intl.Locale` objects. Defaults to the system locale.

`type` : The type of list: `"conjunction"` for “and” lists (default), `"disjunction"` for “or” lists, or `"unit"` for simple comma-separated lists.

`style` : The formatting style: `"long"` (default), `"short"`, or `"narrow"`.

> [!NOTE] Do not use `.join(", ")` for choice lists, as this concatenates all choices into a single value string, losing individual formatting: `"error, warn, info, debug"` instead of `"error", "warn", "info", "debug"`.

> [!NOTE] The exact formatting depends on the locale. If no locale is specified, `valueSet()` uses the system default locale, which may vary across environments. For consistent formatting, always specify a locale explicitly (e.g., `{ locale: "en-US" }`).

### Combined examples

```ts
const userInput: string = "";
const userValue: string = "";
import {
  commandLine,
  envVar,
  message,
  metavar,
  optionName,
  optionNames,
  url,
  values,
} from "@optique/core/message";

const examples = {
  // Automatic value embedding
  simpleValue: message`Invalid value ${userInput}.`,

  // Single option name highlighting
  optionRef: message`Unknown option ${optionName("--invalid")}.`,

  // Multiple option alternatives
  helpOptions: message`Try ${optionNames(["--help", "-h"])} for usage.`,

  // Metavariable for documentation
  usage: message`Expected ${metavar("FILE")} argument.`,

  // Environment variable reference
  envError: message`Environment variable ${envVar("DATABASE_URL")} is not set.`,

  // Command-line example
  cmdExample: message`Run ${commandLine("myapp --config app.json")} to start.`,

  // URL reference
  helpUrl: message`For help, visit ${url("https://example.com/help")}.`,

  // Consecutive values
  invalidFiles: message`Cannot process files ${values(["missing.txt", "readonly.txt"])}.`,

  // Combined components
  complex: message`Option ${optionName("--port")} expects ${metavar("NUMBER")}, got ${userValue}.`,
};
```

Here's how these examples appear in the terminal:

## Value interpolation

When you embed string values directly in a message template, they are automatically treated as user values:

```ts
import { message } from "@optique/core/message";
const userInput: string = "invalid-port";

// Direct value interpolation - automatically quoted and styled
const error = message`Invalid port ${userInput}.`;
```

## Explicit component creation

For dynamic message construction or when you need precise control:

```ts
const isLongForm: boolean = true;
const args: readonly string[] = [];
import { message, optionName, optionNames, metavar, values } from "@optique/core/message";

// Dynamic option reference
const option = isLongForm ? "--verbose" : "-v";
const helpMessage = message`Use ${optionName(option)} for detailed output.`;

// Multiple option alternatives
const optionsMessage = message`Try ${optionNames(["--help", "-h", "-?"])} for usage.`;

// Consecutive values
const valuesMessage = message`Invalid values: ${values(args)}.`;

// Metavariable in error context
const typeError = message`Expected ${metavar("STRING")}, got ${metavar("NUMBER")}.`;
```

## Message composition

You can compose complex messages by embedding existing `Message` objects within new message templates. When a `Message` object is interpolated, its components are automatically concatenated:

```ts
import { message, optionName, metavar } from "@optique/core/message";

// Create reusable message components
const invalidInput = message`invalid input format.`;
const missingOption = message`required option ${optionName("--config")} not found.`;

// Compose messages by embedding existing ones
const contextualError = message`Configuration error: ${invalidInput}`;
const detailedError = message`Setup failed - ${missingOption}`;

// Complex composition with multiple message parts
const troubleshootingInfo = message`Check ${metavar("FILE")} permissions.`;
const fullError = message`${detailedError} ${troubleshootingInfo}`;
```

This composition feature enables building structured error messages from reusable components:

```ts
import { message, optionName } from "@optique/core/message";

// Base error messages
const errorMessages = {
  fileNotFound: (filename: string) => message`File ${filename} not found.`,
  permissionDenied: (action: string) => message`Permission denied for ${action}.`,
  invalidFormat: (format: string) => message`Invalid ${format} format.`,
};

// Compose complex errors from base messages
function createFileError(filename: string, action: string) {
  const baseError = errorMessages.fileNotFound(filename);
  const permissionError = errorMessages.permissionDenied(action);

  return message`Operation failed: ${baseError} ${permissionError}`;
}

// Usage in parser error handling
const configError = createFileError("config.json", "read");
const validationError = message`${errorMessages.invalidFormat("JSON")} in configuration.`;
```

## Line break handling

_Available since Optique 0.7.0._

The `formatMessage()` function handles line breaks in a way similar to Markdown, distinguishing between soft breaks (word wrap points) and hard breaks (actual paragraph separations):

### Explicit line break term (`lineBreak()`)

_Available since Optique 0.10.0._

Use `lineBreak()` when you want an explicit single-line break between message parts. Unlike single newlines in `text()` terms, this is always rendered as an actual line break.

```ts
import { commandLine, lineBreak, message } from "@optique/core/message";

const examples = message`Examples:${lineBreak()}
  Bash: ${commandLine(`eval "$(mycli completion bash)"`)}${lineBreak()}
  zsh:  ${commandLine(`eval "$(mycli completion zsh)"`)}`;
```

This renders as:

```
Examples:
  Bash: eval "$(mycli completion bash)"
  zsh:  eval "$(mycli completion zsh)"
```

Note that `lineBreak()` absorbs the newline that immediately follows it in a template literal. In the example above, each `${lineBreak()}` is followed by a real newline character in the source, but that newline is dropped rather than being normalized to a space. This means you can write multi-line template literals naturally—breaking the source line right after `${lineBreak()}`—and the output will not gain a spurious leading space on the next line.

### Single newlines (`\n`)

Single newlines in `text()` terms are treated as soft breaks and converted to spaces. This allows you to write long messages across multiple lines in source code while rendering them as continuous text:

```ts
import { message, text } from "@optique/core/message";

// Long message written across multiple lines
const msg = message`This is a very long error message that\nspans multiple lines in the source code\nbut renders as continuous text.`;
```

This renders as:

```
This is a very long error message that spans multiple lines in the source code but renders as continuous text.
```

### Double newlines (`\n\n`)

Double or more consecutive newlines are treated as hard breaks, creating actual paragraph separations in the output:

```ts
import { message, text } from "@optique/core/message";

// Message with paragraph break
const msg = [
  text("First paragraph with important information."),
  text("\n\n"),
  text("Second paragraph with additional details."),
];
```

This renders as:

```
First paragraph with important information.

Second paragraph with additional details.
```

This distinction is particularly useful for multi-part error messages, such as those with suggestions or help text, ensuring proper spacing between the base error and additional information.

> [!NOTE] Prior to Optique 1.0.0, double newlines were rendered as a single newline (`\n`) in the output, making them visually indistinguishable from `lineBreak()`. Since 1.0.0, they are rendered as a double newline (`\n\n`) to clearly separate paragraphs.

## Terminal output

Once you've created structured messages, you can output them to the terminal using the print functions provided by `@optique/run/print`.

The `print()` function displays messages to stdout with automatic formatting:

```ts
import { print } from "@optique/run";
import { message, optionName } from "@optique/core/message";

const configFile = "app.config.json";
const port = 3000;

// Simple informational output
print(message`Starting application...`);

// Output with embedded values
print(message`Configuration loaded from ${configFile}.`);
print(message`Server listening on port ${String(port)}.`);

// Output with CLI elements
print(message`Use ${optionName("--verbose")} for detailed logging.`);
```

By default, `print()` automatically detects whether your terminal supports colors and adjusts the formatting accordingly. Values are highlighted, option names are styled consistently, and the output width adapts to your terminal size.

## Error handling

The `printError()` function is specifically designed for error messages, outputting to stderr with an `Error: ` prefix:

```ts
import { printError } from "@optique/run";
import { message, optionName } from "@optique/core/message";

const filename = "missing.txt";
const invalidValue = "not-a-number";

// Simple error message
printError(message`File ${filename} not found.`);

// Error with CLI context
printError(message`Invalid value ${invalidValue} for ${optionName("--port")}.`);

// Critical error that exits the process
printError(message`Cannot connect to database.`, { exitCode: 1 });
```

When you provide an `exitCode`, the function will terminate the process after displaying the error. This is useful for fatal errors that should stop execution immediately.

## Custom printers

For specialized output needs, you can create custom printers with predefined formatting options:

```ts
import { createPrinter } from "@optique/run";
import { message, metavar, optionName } from "@optique/core/message";

// Create a printer for debugging output
const debugPrint = createPrinter({
  stream: "stderr",
  colors: true, // Force colors even in non-TTY
  quotes: false, // Disable quote marks around values
});

// Create a printer for plain text logs
const logPrint = createPrinter({
  colors: false, // Disable all colors
  quotes: true, // Ensure values are clearly marked
  maxWidth: 80, // Wrap long lines at 80 characters
});

// Use custom printers
debugPrint(message`Debugging ${metavar("MODULE")} initialization.`);
logPrint(message`Processing file ${metavar("FILENAME")}.`);
```

## Output customization

All output functions accept formatting options to override automatic detection:

```ts
import { print, printError } from "@optique/run";
import { message, optionName } from "@optique/core/message";

// Force specific formatting
print(message`Status: ${optionName("--quiet")} mode enabled.`, {
  colors: false, // Disable colors
  quotes: true, // Force quote marks
  maxWidth: 60, // Wrap at 60 characters
});

// Output to different stream
print(message`Debug information.`, { stream: "stderr" });

// Error without automatic exit
printError(message`Warning: deprecated ${optionName("--old-flag")}.`);
```

The formatting options give you fine-grained control while maintaining the structured nature of your messages across different output contexts.

## Customizing parser error messages

_Available since Optique 0.5.0._

Optique allows you to customize error messages for all parser types through their `errors` option. This provides better user experience by giving context-specific feedback instead of generic error messages.

### Basic parser errors

Most primitive parsers support customizing their core error conditions:

```ts
import { option, flag } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message, optionName, metavar, value, type Message } from "@optique/core/message";

// Option parser with custom errors
const portOption = option("--port", integer(), {
  errors: {
    missing: message`${optionName("--port")} is required for server startup.`,
    invalidValue: (error: Message) => message`Port validation failed: ${error}`,
    endOfInput: message`${optionName("--port")} requires a ${metavar("NUMBER")}.`,
  },
});

// Flag parser with custom error
const verboseFlag = flag("--verbose", {
  errors: {
    duplicate: (token: string) =>
      message`${optionName("--verbose")} was already specified: ${token}.`,
    unexpectedValue: (name, input) =>
      message`${optionName(name)} takes no value, got ${value(input)}.`,
  },
});
```

See [`flag()` custom errors](#custom-errors) for the `unexpectedValue` option and its availability.

### Function-based error messages

Error messages can be functions that receive the problematic input and return a customized message. This allows for more specific and helpful feedback:

```ts
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message, optionName, type Message } from "@optique/core/message";

const formatOption = option("--format", string(), {
  errors: {
    // Static message
    missing: message`Output format must be specified.`,

    // Dynamic message based on original error
    invalidValue: (error: Message) => {
      return message`Invalid format specified: ${error}`;
    },
  },
});
```

### Combinator error customization

Parser combinators like `or()` and `longestMatch()` also support error customization for better failure reporting:

```ts
import { or } from "@optique/core/constructs";
import { constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message, optionName } from "@optique/core/message";

// Custom error when no alternative matches
const configOption = option("--config", string());
const helpOption = option("--help");
const configOrHelp = or(configOption, helpOption, {
  errors: {
    noMatch: message`Either provide ${optionName("--config")} or use help option.`,
    unexpectedInput: (token: string) =>
      message`Unexpected input ${token}. Expected configuration or help option.`,
  },
});
```

### Object parser error customization

Object parsers can customize errors for missing required fields and unexpected properties:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message, optionName } from "@optique/core/message";

const serverConfig = object(
  {
    host: option("--host", string()),
    port: option("--port", integer()),
  },
  {
    errors: {
      unexpectedInput: (token: string) => message`Unknown server option ${optionName(token)}.`,
      endOfInput: message`Server configuration incomplete. Expected more options.`,
    },
  },
);
```

### Multiple parser error customization

Multiple parsers can provide custom messages for count validation:

```ts
import { multiple } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message, optionName, metavar } from "@optique/core/message";

const inputFiles = multiple(option("--input", string()), {
  min: 1,
  max: 5,
  errors: {
    tooFew: (count: number, min: number) =>
      message`At least ${String(min)} input file(s) required, got ${String(count)}.`,
    tooMany: (count: number, max: number) =>
      message`Maximum ${String(max)} input files allowed, got ${String(count)}.`,
  },
});
```

### Value parser error customization

Value parsers can also provide custom error messages for validation failures. This allows you to give more specific feedback when user input doesn't meet the expected format or constraints.

```ts
import { option } from "@optique/core/primitives";
import { string, integer, choice, url } from "@optique/core/valueparser";
import { message, optionName, values, text } from "@optique/core/message";

// String parser with pattern validation
const codeOption = option(
  "--code",
  string({
    pattern: /^[A-Z]{3}-\d{4}$/,
    errors: {
      patternMismatch: (input, pattern) => message`Code ${input} must follow format ABC-1234.`,
    },
  }),
);

// Integer parser with range validation
const portOption = option(
  "--port",
  integer({
    min: 1024,
    max: 65535,
    errors: {
      invalidInteger: message`Port must be a whole number.`,
      belowMinimum: (value, min) =>
        message`Port ${text(value.toString())} too low. Use ${text(min.toString())} or higher.`,
      aboveMaximum: (value, max) =>
        message`Port ${text(value.toString())} too high. Maximum is ${text(max.toString())}.`,
    },
  }),
);

// Choice parser with custom suggestions
const formatOption = option(
  "--format",
  choice(["json", "yaml", "xml"], {
    errors: {
      invalidChoice: (input, choices) =>
        message`Format ${input} not supported. Available: ${values(choices)}.`,
    },
  }),
);

// URL parser with protocol restrictions
const endpointOption = option(
  "--endpoint",
  url({
    allowedProtocols: ["https:"],
    errors: {
      invalidUrl: message`Please provide a valid web address.`,
      disallowedProtocol: (protocol, allowedProtocols) =>
        message`Only secure connections allowed. Use ${values(allowedProtocols)} instead of ${protocol}.`,
    },
  }),
);
```

Value parser error customization works with all built-in parsers:

`string()` : Custom `patternMismatch` errors for regex validation

`integer()` and `float()` : Custom `invalidInteger`/`invalidNumber`, `belowMinimum`, and `aboveMaximum` errors

`choice()` : Custom `invalidChoice` errors with available options

`url()` : Custom `invalidUrl` and `disallowedProtocol` errors

`locale()` : Custom `invalidLocale` errors for malformed locale identifiers

`uuid()` : Custom `invalidUuid` and `disallowedVersion` errors

### Additional packages

The error customization system also extends to additional Optique packages:

#### `@optique/run` package

```ts
import { option } from "@optique/core/primitives";
import { path } from "@optique/run/valueparser";
import { message, text, values } from "@optique/core/message";

// File path parser with custom validation errors
const configFile = option(
  "--config",
  path({
    mustExist: true,
    type: "file",
    extensions: [".json", ".yaml", ".yml"],
    errors: {
      pathNotFound: (input) => message`Configuration file ${input} not found.`,
      notAFile: message`Configuration must be a file, not a directory.`,
      invalidExtension: (input, extensions, actualExt) =>
        message`Config file ${input} has wrong extension ${actualExt}. Expected: ${values(extensions)}.`,
    },
  }),
);

// Output directory with creation support
const outputDir = option(
  "--output",
  path({
    type: "directory",
    allowCreate: true,
    errors: {
      parentNotFound: (parentDir) =>
        message`Cannot create output directory: parent ${parentDir} doesn't exist.`,
      notADirectory: (input) => message`Output path ${input} exists but is not a directory.`,
    },
  }),
);
```

#### `@optique/temporal` package

```ts
import { option } from "@optique/core/primitives";
import { instant, duration, timeZone } from "@optique/temporal";
import { message } from "@optique/core/message";

// Timestamp parser with user-friendly errors
const startTime = option(
  "--start",
  instant({
    errors: {
      invalidFormat: (input) =>
        message`Start time ${input} is invalid. Use ISO 8601 format like 2023-12-25T10:30:00Z.`,
    },
  }),
);

// Duration parser with contextual errors
const timeout = option(
  "--timeout",
  duration({
    errors: {
      invalidFormat: message`Timeout must be in ISO 8601 duration format (e.g., PT30S, PT5M, PT1H).`,
    },
  }),
);

// Timezone parser with helpful suggestions
const timezone = option(
  "--timezone",
  timeZone({
    errors: {
      invalidFormat: (input) =>
        message`Timezone ${input} is not valid. Use IANA identifiers like America/New_York or UTC.`,
    },
  }),
);
```

### Best practices for custom errors

When customizing error messages, follow these patterns for consistent and helpful user experience:

1.  _Be specific_: Include the problematic input value when possible
2.  _Provide context_: Reference the specific option or command involved
3.  _Suggest solutions_: Mention valid alternatives or corrective actions
4.  _Use consistent styling_: Apply proper component types for CLI elements

```ts
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message, optionName, metavar, values, type Message } from "@optique/core/message";

// Good: Specific, contextual, actionable
const databaseUrl = option("--database", string(), {
  errors: {
    missing: message`Database connection required. Set ${optionName("--database")} or DATABASE_URL environment variable.`,
    invalidValue: (error: Message) => {
      return message`Database URL validation failed: ${error}`;
    },
  },
});

// Good: Lists valid alternatives with custom validation
const logLevel = option("--log-level", string(), {
  errors: {
    invalidValue: (error: Message) => {
      const validLevels = ["debug", "info", "warn", "error"];
      return message`Log level validation failed: ${error}. Valid levels: ${values(validLevels)}.`;
    },
  },
});
```

Custom error messages integrate seamlessly with Optique's structured message system, ensuring consistent formatting and proper terminal output regardless of whether colors are enabled or disabled.

### Suggestion message customization

_Available since Optique 0.7.0._

Optique's automatic “Did you mean?” suggestions can also be customized through the `errors` option. This allows you to control how suggestion messages are formatted or disable them entirely for specific parsers.

#### Option and flag parsers

The `option()` and `flag()` parsers support a `noMatch` error option that receives both the invalid input and an array of similar valid options.

```ts
import { option, flag } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";
import { message, values } from "@optique/core/message";

// Custom suggestion format
const portOption = option("--port", integer(), {
  errors: {
    noMatch: (invalidOption, suggestions) =>
      suggestions.length > 0
        ? message`Unknown option ${invalidOption}. Try: ${values(suggestions)}`
        : message`Unknown option ${invalidOption}.`,
  },
});

// Disable suggestions by ignoring the suggestions parameter
const quietOption = option("--quiet", {
  errors: {
    noMatch: (invalidOption, _suggestions) => message`Invalid option: ${invalidOption}`,
  },
});

// Use static message (no suggestions)
const verboseFlag = flag("--verbose", {
  errors: {
    noMatch: message`Please use a valid flag.`,
  },
});
```

#### Command parser

The `command()` parser's `notMatched` error option now receives suggestions as an optional third parameter:

```ts
import { command } from "@optique/core/primitives";
import { object } from "@optique/core/constructs";
import { message, values } from "@optique/core/message";

const addCmd = command("add", object({}), {
  errors: {
    notMatched: (expected, actual, suggestions) => {
      if (actual == null) {
        return message`Expected ${expected} command.`;
      }
      if (suggestions && suggestions.length > 0) {
        return message`Unknown command ${actual}. Similar commands: ${values(suggestions)}`;
      }
      return message`Unknown command ${actual}.`;
    },
  },
});
```

#### Deferred mismatch diagnostics

_This behavior is available since Optique 1.4.0._

For `option()`, `flag()`, `negatableFlag()`, and `command()`, Optique builds a mismatch message when the failure is selected or its `error` property is read. A successful parse can discard mismatches without calling their error callbacks or searching for suggestions. Keep these callbacks free of side effects. Exceptions from a deferred callback surface when the error is read.

Custom parser wrappers can forward an unselected failure unchanged to preserve this behavior. Reading `result.error`, spreading a failure object, or serializing it requests the message. Top-level `parseSync()` and `parseAsync()` return a fully built error on failure.

#### Combinator and object parsers

The `or()`, `longestMatch()`, and `object()` parsers support a `suggestions` error option that customizes how suggestions are formatted. This function receives the array of suggestions and returns a message to append to the error:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message, values, text } from "@optique/core/message";

// Custom suggestion formatting
const config = object(
  {
    host: option("--host", string()),
    port: option("--port", integer()),
  },
  {
    errors: {
      suggestions: (suggestions) =>
        suggestions.length > 0 ? message`Available options: ${values(suggestions)}` : [],
    },
  },
);

// Disable suggestions entirely
const strictConfig = object(
  {
    host: option("--host", string()),
    port: option("--port", integer()),
  },
  {
    errors: {
      suggestions: () => [], // Return empty message to disable suggestions
    },
  },
);
```

The `suggestions` formatter is called with an array of similar valid option/command names found through Levenshtein distance matching. You can:

- Format suggestions differently (e.g., comma-separated instead of list)
- Add additional context or help text
- Filter or reorder suggestions
- Return an empty array to disable suggestions

```ts
import { or } from "@optique/core/constructs";
import { command } from "@optique/core/primitives";
import { object } from "@optique/core/constructs";
import { message, optionName, text, type Message } from "@optique/core/message";

const addCmd = command("add", object({}));
const commitCmd = command("commit", object({}));

const parser = or(addCmd, commitCmd, {
  errors: {
    suggestions: (suggestions) => {
      if (suggestions.length === 0) return [];
      if (suggestions.length === 1) {
        return message`Did you mean ${optionName(suggestions[0])}?
            Run with ${optionName("--help")} for usage.`;
      }
      // Format as comma-separated list
      let parts: Message = [text("Did you mean: ")];
      for (let i = 0; i < suggestions.length; i++) {
        parts =
          i > 0
            ? [...parts, text(", "), optionName(suggestions[i])]
            : [...parts, optionName(suggestions[i])];
      }
      return [...parts, text("?")];
    },
  },
});
```

Note that if you provide a custom `unexpectedInput` error, suggestions will not be added automatically. You must use the `suggestions` formatter if you want suggestions with a custom `unexpectedInput` message.

## Automatic “Did you mean?” suggestions

_Available since Optique 0.7.0._

Optique automatically provides helpful “Did you mean?” suggestions when users make typos in option names or command names. This feature works transparently without requiring any configuration—when a user enters an invalid option or command that's similar to a valid one, Optique suggests the correct alternative:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { run } from "@optique/run";

const parser = object({
  verbose: option("--verbose"),
  version: option("--version"),
  verify: option("--verify"),
});

run(parser, { args: ["--verbos"] }); // User typo
```

This produces the error:

```
Error: No matched option for `--verbos`.
Did you mean `--verbose`?
```

### How it works

The suggestion system uses [Levenshtein distance] to find similar names among available options and commands. It automatically:

- Compares the invalid input against all valid option and command names
- Finds matches within an edit distance of 3 characters
- Filters candidates by distance ratio (at most 50% of input length)
- Suggests up to 3 closest matches
- Uses case-insensitive comparison for better user experience

[Levenshtein distance]: https://en.wikipedia.org/wiki/Levenshtein_distance

### Multiple suggestions

When multiple similar options exist, Optique shows all relevant suggestions:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { run } from "@optique/run";

const parser = object({
  verbose: option("--verbose"),
  version: option("--version"),
  verify: option("--verify"),
});

run(parser, { args: ["--ver"] }); // Ambiguous typo
```

This produces:

```
Error: No matched option for `--ver`.
Did you mean one of these?
  `--verify`
  `--version`
  `--verbose`
```

### Command name suggestions

The feature works equally well with subcommand names:

```ts
import { object, or } from "@optique/core/constructs";
import { command } from "@optique/core/primitives";

const addCmd = command("add", object({}));
const commitCmd = command("commit", object({}));
const parser = or(addCmd, commitCmd);
```

When a user types `comit` instead of `commit`:

```
Error: Expected command commit, but got comit.
Did you mean `commit`?
```

### Suggestion thresholds

Suggestions are only shown when they're likely to be helpful. Optique won't suggest options that are too different from what the user typed:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { run } from "@optique/run";

const parser = object({
  verbose: option("--verbose"),
  quiet: option("--quiet"),
});

run(parser, { args: ["--xyz"] }); // Too different
```

This produces an error without suggestions:

```
Error: Unexpected option or argument: `--xyz`.
```

The thresholds ensure that suggestions are relevant without overwhelming users with unrelated options.

### Integration with error messages

Suggestions are automatically appended to error messages with proper formatting, including appropriate line breaks for readability. They work seamlessly with both colored and non-colored terminal output, and integrate with custom error messages you may have defined.

## Terminal themes

_This API is available since Optique 1.3.0._

Pass a `theme` to customize semantic elements throughout help and errors. `TerminalTheme` and the related fragment types are exported from _@optique/core/terminal_ and _@optique/core_. Each callback receives the original term and a context containing its default, unstyled display text:

```ts
import { createMessageFormatter, message } from "@optique/core/message";
import type { TerminalTheme } from "@optique/core/terminal";

const theme: TerminalTheme = {
  value: (_term, context) => ({
    type: "style",
    style: { foreground: [230, 160, 80] },
    children: [{ type: "text", text: context.text }],
  }),
  errorLabel: () => ({ type: "text", text: "Problem:" }),
};
const format = createMessageFormatter(theme);
format(message`Invalid value ${"example"}.`, { colors: true });
```

Omitted roles retain their defaults. The default `values` and `optionNames` callbacks format their children through the effective scalar callbacks, so a `value` override also affects lists. A callback can delegate children with `context.format(term)` or explicitly delegate its own role with `defaultTerminalTheme.value(term, context)`. Calling `context.format()` on its own role without a terminating condition causes recursion.

`context.text` includes the default quoting selected by `context.quotes`. `context.usage` distinguishes command names, positional arguments, option values, and literal values in usage output. Message text retains its existing whitespace normalization; `text` and `lineBreak` are not theme callback roles.

In addition to the message roles, themes cover `programName`, `label`, `syntaxPunctuation`, and `errorLabel`. Labels and punctuation include a `kind` field to distinguish headings, usage separators, optional brackets, and annotation affixes. Set `annotationStyles.default` or `annotationStyles.choices` to customize the surrounding annotation style; `{}` removes the default dim styling while preserving child value styles.

A `TerminalFragment` is a tree of `text`, `concat`, `style`, and `link` nodes. A newline in a text leaf forces a line break; each line within a leaf is an indivisible wrapping unit. Use several leaves when a replacement should allow wrapping between its parts. Help labels and annotation affixes are measured per line. A multiline suffix reserves space beside the message only for its first line; its remaining lines must fit the description column. Styles support named basic/bright colors, RGB tuples, indexed colors (`{ index: 123 }`), and `bold`, `dim`, `italic`, and `underline`. A `false` attribute cancels an inherited attribute. Color channels and indices must be integers from 0 to 255; invalid values throw `RangeError` when rendered. Links use an `href` and child fragments. With `colors: false`, styles and hyperlink escape sequences are omitted while replacement text remains visible.

Themes should use pure callbacks. A layout pass may cache a leaf while measuring and rendering it. `createMessageFormatter()` and `createPrinter()` snapshot callback selection when created; changing the supplied theme object later does not replace those callbacks.

### Environment and alias annotation styles

_This API is available since Optique 1.4.0._

Set `annotationStyles.environment` or `annotationStyles.aliases` to customize the respective annotation. As with defaults and choices, `{}` removes the default dim styling. Environment names use the `envVar` callback, with quoting disabled in help annotations. See [environment display](#environment-display) and [showing command aliases](#alias-display) for how to enable the annotations.

## Injecting a message formatter

_This API is available since Optique 1.3.0._

Use `messageFormatter` when you need to replace whole-message rendering. The callback receives the original `Message` and optional `MessageFormatterOptions`: `colors`, `quotes`, `maxWidth`, and `initialWidth`. It owns the returned text, including any terminal styling.

```ts
import { formatMessage, type MessageFormatter } from "@optique/core/message";
import { run } from "@optique/run";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const messageFormatter: MessageFormatter = (message, options) => formatMessage(message, options);

run(option("--name", string()), {
  messageFormatter,
  help: "option",
});
```

`formatDocPage()`, the core runner functions, `run()` and its variants, `runProgram()`, `print()`, `printError()`, and `createPrinter()` accept both `messageFormatter` and `theme`. An explicit formatter takes precedence for messages; the theme still formats surrounding headings, usage, and error labels. With only a theme, these APIs derive the message formatter from it. `formatUsage()` and `formatUsageTerm()` accept `theme`.

`initialWidth` counts columns already occupied on the first line, without inserting padding. It resets after a line break. In help entries it accounts for an overlong option beside the description; in `printError()` it includes the error label. `formatMessage()` accepts it too. A negative width throws `RangeError`; a fractional or nonfinite width throws `TypeError`.

The legacy `formatMessage()` color object with `resetSuffix` remains supported. An injected formatter receives a boolean `colors` value instead. Optique does not inspect or rewrite ANSI resets in arbitrary formatter output.

These options affect terminal presentation. Structured error callbacks, canonical exception messages, completion protocol descriptions, and version strings keep their original content. Themes customize semantic leaves within Optique's existing layouts; they do not replace the help-page layout itself.

# Runners and execution

Once you've built a parser using combinators, you need to execute it against command-line arguments. Optique provides three different approaches with varying levels of automation and control: the low-level `parse()` function, the mid-level `runParser()` function from `@optique/core/facade`, and the high-level `run()` function from _@optique/run_ with full process integration.

Each approach serves different use cases, from fine-grained control over parsing results to completely automated CLI applications that handle everything from argument extraction to process exit codes.

## Bundling parsers with metadata

Optique supports two approaches for providing program metadata (name, version, description, etc.):

1.  _Bundled with `Program`_: Create a single object containing both parser and metadata
2.  _Passed as options_: Provide metadata directly to `runParser()` or `run()`

### Using the `Program` interface

The `Program` interface from `@optique/core/program` bundles your parser with metadata:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

const parser = object({
  name: option("-n", "--name", string()),
  port: option("-p", "--port", integer({ min: 1000 })),
});

const prog = defineProgram({
  parser,
  metadata: {
    name: "myserver",
    version: "1.0.0",
    brief: message`A powerful server application`,
    description: message`This server processes requests efficiently.`,
    author: message`Jane Doe <jane@example.com>`,
    bugs: message`Report bugs at https://github.com/user/repo/issues`,
    examples: message`
      ${message`myserver --name server1 --port 8080`}
      ${message`myserver --help`}
    `,
    footer: message`Visit https://example.com for more info.`,
  },
});
```

_Benefits of using `Program`:_

- Metadata is defined once and reused everywhere
- `runParser()` and `run()` automatically reuse the program name and help-text metadata
- Version display can still opt into `metadata.version` explicitly
- Man page generation and related tooling can reuse the same metadata
- Cleaner API with fewer parameters to pass

_When to use `Program`:_

- Production CLI applications with version numbers and help text
- Projects where metadata needs to be shared across multiple entry points
- When building reusable CLI components

_When to pass metadata as options:_

- Simple scripts or prototypes without versioning
- One-off tools where metadata isn't reused
- When metadata needs to be computed dynamically at runtime

Both approaches are fully supported and you can choose based on your needs.

## Low-level parsing with `parse()`

The `parse()` function from `@optique/core/parser` provides the most basic parsing operation. It takes a parser and an array of string arguments, returning a result object that you must handle manually.

```ts
import { object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { formatMessage } from "@optique/core/message";

const parser = object({
  name: option("-n", "--name", string()),
  port: option("-p", "--port", integer({ min: 1000 })),
});

const result = parse(parser, ["--name", "server", "--port", "8080"]);

if (result.success) {
  console.log(`Starting ${result.value.name} on port ${result.value.port}.`);
} else {
  console.error(`Parse error: ${formatMessage(result.error)}.`);
  process.exit(1);
}
```

The `parse()` function returns a discriminated union type that indicates success or failure:

```ts
import { object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { formatMessage } from "@optique/core/message";

const parser = object({ name: option("-n", "--name", string()) });
const result = parse(parser, ["--name", "test"]);

// Result type is: { success: true, value: { name: string } } |
//                { success: false, error: Message }
if (result.success) {
  // TypeScript knows this is the success case
  result.value.name; // string
} else {
  // TypeScript knows this is the error case
  formatMessage(result.error); // string
}
```

Use `parse()` when you need complete control over error handling, want to integrate parsing into a larger application flow, or need to handle multiple parsing attempts.

When the caller also needs to know where a failure occurred, use `parseDetailed()`. It runs the same parse and completion phases as `parse()`, but its failure result also contains `remainingArgs` and the canonical `commandPath`. Parser-focused tests can use the corresponding `parseArgs()` and `parseArgsSync()` helpers from _@optique/testing/parser_.

## Mid-level execution with `@optique/core/facade`

The `runParser()` function from `@optique/core/facade` adds automatic help generation and formatted error messages while still giving you control over program behavior through callbacks. It accepts either a `Program` object or a parser with metadata passed via options.

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { runParser } from "@optique/core/facade";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

const parser = object({
  name: option("-n", "--name", string()),
  port: option("-p", "--port", integer({ min: 1000 })),
});

const prog = defineProgram({
  parser,
  metadata: {
    name: "myserver",
    version: "1.0.0",
    brief: message`A powerful server application`,
  },
});

// Program metadata provides the program name and documentation fields
const config = runParser(
  prog,
  process.argv.slice(2), // arguments
  {
    help: {
      // Enable help functionality
      command: true, // Enable help command
      option: true, // Enable --help option
      onShow: process.exit, // Exit after showing help
    },
    version: {
      // Enable version functionality
      option: true, // Enable --version flag
      value: prog.metadata.version!, // Use version from metadata
      onShow: process.exit, // Exit after showing version
    },
    colors: process.stdout.isTTY, // Auto-detect color support
    onError: process.exit, // Exit with error code
  },
);

config; // Its result type is:

console.log(`Starting ${config.name} on port ${config.port}.`);
```

Alternatively, you can pass metadata directly without using `Program`:

```ts
import { object } from "@optique/core/constructs";
import { runParser } from "@optique/core/facade";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

const parser = object({
  name: option("-n", "--name", string()),
  port: option("-p", "--port", integer({ min: 1000 })),
});

const config = runParser(
  parser,
  "myserver", // program name
  process.argv.slice(2), // arguments
  {
    brief: message`A powerful server application`,
    help: {
      command: true,
      option: true,
      onShow: process.exit,
    },
    version: {
      option: true,
      value: "1.0.0",
      onShow: process.exit,
    },
    colors: process.stdout.isTTY,
    onError: process.exit,
  },
);

console.log(`Starting ${config.name} on port ${config.port}.`);
```

When configured, both approaches automatically handle:

- _Help generation_: Creates formatted help text from parser structure
- _Version display_: Shows version information via `--version` or `version` command
- _Shell completion_: Generates completion scripts and handles completion requests
- _Error formatting_: Shows clear error messages with usage information
- _Meta request parsing_: Recognizes configured help/version/completion flags and subcommands
- _Usage display_: Shows command syntax when errors occur

Built-in help, version, and completion requests are parser-aware. The runner treats `help`, `version`, `completion`, `--help`, `--version`, `--completion`, and any configured aliases as meta requests only when the user parser leaves them unconsumed. If your parser accepts the same token sequence as ordinary data, such as a positional `help` value or an option value `--help`, the parse result wins and the runner does not intercept it.

The `RunOptions` interface provides extensive customization:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { runParser } from "@optique/core/facade";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

const parser = object({ name: option("-n", "--name", string()) });

const prog = defineProgram({
  parser,
  metadata: {
    name: "myapp",
    version: "2.1.0",
    brief: message`A powerful CLI tool`,
    description: message`This tool processes data efficiently.`,
    footer: message`Visit https://example.com for more info`,
  },
});

const result = runParser(prog, ["--name", "test"], {
  colors: true, // Force colored output
  maxWidth: 80, // Wrap text at 80 columns
  termWidth: "auto", // Fit the term column to visible entries
  usageLine: [{ type: "ellipsis" }], // Show a compact root synopsis
  commandList: "top-level", // Show only first-level commands
  showDefault: true, // Show default values in help text
  help: {
    // Grouped help API
    option: true, // Only --help option, no help command
  },
  version: {
    // Version functionality
    command: true, // Both --version option and version command
    option: true,
    value: prog.metadata.version!, // Use version from metadata
  },
  completion: {
    // Shell completion functionality
    command: { names: ["completions"] }, // Use plural command name
    option: true,
  },
  aboveError: "help", // Show full help before error messages
  stderr: (text) => {
    // Custom error output handler
    console.error(`ERROR: ${text}`);
  },
  stdout: console.log, // Custom help output handler
});
```

Use this approach when you need automatic help and error handling but want control over process behavior, or when integrating with frameworks that manage process lifecycle.

Pass `usageLine: [{ type: "ellipsis" }]` to replace a large root synopsis with a compact line such as `Usage: myapp ...`. The override applies to top-level full help from `--help`, the root help command, and `aboveError: "help"`. Subcommand help continues to use the matching `command()` parser's `usageLine`, when present.

`usageLine` also accepts a `(defaultUsageLine: Usage) => Usage` callback. The callback receives the generated root usage after built-in help, version, and completion entries have been added. It changes only help rendering, not parsing, suggestions, or shell completion.

Pass `showUsage: false` when a command menu should show the brief, description, and generated sections without the `Usage:` synopsis. The setting applies to full help pages, including help rendered above parse errors with `aboveError: "help"`. It does not change the explicit usage-only preamble from `aboveError: "usage"`.

Individual commands can [override the runner's `showUsage` default](#command-usage-visibility).

Pass `commandList: "top-level"` when a top-level command menu should show only first-level commands instead of recursively listing every nested leaf command. The default, `commandList: "recursive"`, preserves the full command list. The setting does not change subcommand help pages, so users can still drill down with `<command> --help`.

Pass `termWidth: "auto"` to fit the help term column to its visible content. Optique measures terminal display width, including CJK characters, emoji, and combining sequences, after runner-provided help/version/completion entries have been added. Hidden or degenerate entries and entries without descriptions, displayed defaults, or displayed choices do not widen the column. Omitting `termWidth` keeps the default width of 26, while a number sets an explicit width. When `maxWidth` constrains the layout, automatic sizing reserves at least half of the available space for descriptions. Numeric widths retain their existing fallback behavior.

### Command-scoped error usage

_This option is available since Optique 1.4.0._

Set `errorUsage: "command"` to show the matched command's grammar above a parse error. The default, `errorUsage: "root"`, keeps the whole program's usage. `errorUsage` only takes effect when `aboveError` is `"usage"`.

```ts
import { or } from "@optique/core/constructs";
import { command, constant, option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = or(
  command("config", command("set", option("--port", choice(["80", "443"], { metavar: "PORT" })))),
  command("serve", constant(null)),
);

run(parser, { errorUsage: "command" });
```

For `config set --port invalid`, this shows usage for `config set` without the unrelated `serve` command. Applicable parent options and runner meta options already present in root usage remain visible. Aliases display their canonical command names. A missing or unknown child command shows its matched parent's alternatives.

The scope comes from the failed parse's recorded command path and usage metadata. Formatting does not re-parse the input or reload sources and prompts. An unknown root command, a matched command hidden from usage, or metadata that cannot reliably describe the selected grammar keeps root usage. Optional or repeated command wrappers and independent command groups may also retain root usage.

`errorUsage` leaves `aboveError: "help"` and `aboveError: "none"` unchanged, including the root-usage fallback when full help is unavailable. Neither `errorUsage` mode applies the runner's or a command's help-only `usageLine` override. Error messages, suggestions, callbacks and exit codes are unchanged.

### Structured help callbacks

_The page argument is available since Optique 1.3.0._

Core runners pass `help.onShow(exitCode, page)` the final `DocPage` used for help output. This includes runner-provided help, version, and completion entries, program metadata, root `usageLine` and `commandList` changes, and `helpSections` grouping. Subcommand and meta-command help receive the selected command's page, with its own brief and description and the run-level footer as a fallback.

The runner writes its usual output before calling the callback. To render the page yourself, supply a no-op `stdout` function:

```ts
import { formatDocPage } from "@optique/core/doc";
import { runParser } from "@optique/core/facade";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

runParser(argument(string()), "myapp", ["--help"], {
  stdout: () => {},
  help: {
    option: true,
    onShow(exitCode, page) {
      console.log(formatDocPage("myapp", page, { colors: false }));
      process.exit(exitCode);
    },
  },
});
```

Treat the page as read-only. It is the formatter's input: colors, widths, and section ordering still belong to `formatDocPage()`.

The callback works with `runParserSync()`, `runParserAsync()`, and the `runWith()` family. Existing handlers accepting only the exit code or no arguments still work. Wrappers that invoke the callback must forward both arguments. Help printed on an error path, including `aboveError: "help"`, does not invoke this callback. The higher-level _@optique/run_ API continues to use `onExit(code)`.

#### Usage visibility on the page

_This API is available since Optique 1.4.0._

`page.showUsage` includes the resolved command or runner default when available. Passing `showUsage` directly to `formatDocPage()` overrides it.

### Structured error callbacks

_The message argument is available since Optique 1.3.0._

Core runners pass `onError(exitCode, error)` the structured [`Message`](#structured-messages) used to render an error. This covers parse failures, invalid command paths before help, and missing or unsupported completion shells. When `completion.errors` is configured, the callback receives the chosen custom message. You can inspect the message terms or format them for your application without extracting a reason from rendered stderr text.

For applications that manage parsing themselves, `parseDetailed()` also retains the canonical `commandPath` and `remainingArgs` on failure. These describe parse progress. Neither they nor the `Message` passed to `onError()` provide stable machine error codes. Use the structured values rather than parsing the English text printed by a runner. Changing `errorUsage` only changes the usage shown above the error.

The runner writes its usual output before calling `onError`. The message argument contains the error itself; the runner's `Error: ` prefix, usage/help output, and output-framing newlines are added only when rendering. If your application handles all error reporting, supply a `stderr` callback to suppress or redirect the default output:

```ts
import { runParser } from "@optique/core/facade";
import { formatMessage } from "@optique/core/message";
import { option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";

const parser = option("--port", integer({ min: 1, max: 65535 }));

runParser(parser, "myserver", ["--port", "invalid"], {
  stderr: () => {},
  onError(exitCode, error) {
    console.error(`myserver: ${formatMessage(error, { colors: false })}`);
    process.exit(exitCode);
  },
});
```

The same callback works with `runParserSync()`, `runParserAsync()`, and the `runWith()` family. Existing handlers that accept only the exit code, or no arguments, still work. A wrapper that calls `onError` itself must pass both arguments. The higher-level _@optique/run_ API continues to use `onExit(code)`.

### Explicit sync/async variants

_This API is available since Optique 0.9.0._

The `runParser()` function also has explicit sync/async variants for mode-aware execution:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { object } from "@optique/core/constructs";
import { runParserSync, runParserAsync } from "@optique/core/facade";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

function apiKey(): ValueParser<"async", string> {
  return {
    mode: "async",
    metavar: "KEY",
    placeholder: "",
    async parse(input: string): Promise<ValueParserResult<string>> {
      return { success: true, value: input };
    },
    format: (v) => v,
  };
}
// Sync parser - returns directly
const syncParser = object({
  name: option("-n", "--name", string()),
});
const syncResult = runParserSync(syncParser, "myapp", ["--name", "test"]);

// Async parser - returns Promise
const asyncParser = object({
  key: option("--api-key", apiKey()),
  name: option("-n", "--name", string()),
});
const asyncResult = await runParserAsync(asyncParser, "myapp", [
  "--api-key",
  "abc123",
  "-n",
  "test",
]);
```

`runParserSync()` : Only accepts sync parsers. Returns the parsed value directly. Provides a compile-time error if you pass an async parser.

`runParserAsync()` : Accepts any parser (sync or async). Always returns a `Promise`. Use this when working with parsers that may contain async value parsers.

`runParser()` : The generic function that automatically returns the appropriate type based on the parser's mode.

## High-level execution with _@optique/run_

The `run()` function from _@optique/run_ provides complete process integration with zero configuration required. It automatically handles argument extraction, terminal detection, and process exit.

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { run, print } from "@optique/run";

const parser = object({
  name: option("-n", "--name", string()),
  port: option("-p", "--port", integer({ min: 1000 })),
});

const prog = defineProgram({
  parser,
  metadata: {
    name: "myserver",
    version: "1.0.0",
    brief: message`A powerful server application`,
    description: message`This server processes requests efficiently.`,
    footer: message`Visit https://example.com for more info.`,
  },
});

// Completely automated - just run the program
const config = run(prog, {
  help: "both", // Enable both --help and help command
  version: prog.metadata.version, // Use version from metadata
});

config; // Its result type is:

// If we reach this point, parsing succeeded
print(message`Starting ${config.name} on port ${config.port.toString()}.`);
```

The function automatically:

- _Extracts arguments_ from `process.argv.slice(2)`
- _Uses program name_ from `Program` metadata
- _Auto-detects colors_ from environment preferences and `process.stdout.isTTY`
- _Auto-detects width_ from `process.stdout.columns`, then `COLUMNS`
- _Exits on error_ with code 1 by default

When `help`, `version`, or `completion` is enabled, the same runner also handles those meta requests and exits with code 0.

### Terminal defaults

_Environment-based color defaults are available since Optique 1.3.0._

`run()`, `runSync()`, and `runAsync()` honor environment preferences when `colors` is omitted. A nonempty `FORCE_COLOR` enables colors, including when output is piped. Any nonempty value works, including `0`, `false`, or whitespace. Otherwise, a nonempty `NO_COLOR` or the presence of `NODE_DISABLE_COLORS` disables colors. If none applies, the runner uses `process.stdout.isTTY`.

Empty `FORCE_COLOR` and `NO_COLOR` values are ignored, following the [`FORCE_COLOR`] and [`NO_COLOR`] conventions. An empty `NODE_DISABLE_COLORS` still disables colors. Explicit `colors: true` or `colors: false` overrides all of these defaults.

When `maxWidth` is omitted, the runner uses `process.stdout.columns` if it is a positive finite integer. Otherwise, it tries `COLUMNS`, which must contain only decimal digits and represent a positive finite integer. Leading zeros are allowed; whitespace, fractions, and values such as `80px` are not. If neither source is valid, output remains unwrapped. An automatically detected width that cannot fit the help or error layout also leaves that output unwrapped. An explicit `maxWidth` overrides detection and retains the formatter's validation, including errors for widths too narrow for the content.

On Deno, `FORCE_COLOR` and `NO_COLOR` are readable without environment permissions. To use the other two variables, grant `--allow-env=COLUMNS,NODE_DISABLE_COLORS`. The runner ignores inaccessible variables without requesting permission.

These defaults apply to runner-rendered help, usage, and errors, all using stdout as the detection source even when output callbacks are supplied. `print()`, `printError()`, and `createPrinter()` keep their stream-based defaults; pass their formatting options explicitly when they need to match your runner settings. For repeatable output assertions in tests, set both `colors` and `maxWidth` explicitly.

[`FORCE_COLOR`]: https://force-color.org/
[`NO_COLOR`]: https://no-color.org/

### Configuration options

_@optique/run_'s `run()` function provides several configuration options for fine-tuning behavior:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { run } from "@optique/run";

const parser = object({
  name: option("-n", "--name", string()),
  debug: option("--debug"),
});

const prog = defineProgram({
  parser,
  metadata: {
    name: "my-tool",
    version: "2.0.0",
    brief: message`My CLI Tool`,
    description: message`Processes files efficiently`,
    footer: message`Visit example.com for help`,
  },
});

const config = run(prog, {
  args: ["custom", "args"], // Override process.argv
  colors: true, // Force colored output
  maxWidth: 100, // Set output width
  termWidth: "auto", // Fit terms before descriptions
  stdout: console.log, // Inject output writer for help/version/completion
  stderr: console.error, // Inject error writer
  onExit: process.exit, // Inject exit handler
  showDefault: true, // Show default values in help text
  help: "both", // Enable both --help and help command
  version: {
    // Advanced version configuration
    value: prog.metadata.version!, // Version from metadata
    command: true, // Only version command, no --version option
  },
  aboveError: "usage", // Show usage on errors
  errorExitCode: 2, // Exit code for errors
});
```

### Help system options

Enable built-in help functionality with different modes:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({ name: option("-n", "--name", string()) });
const prog = defineProgram({
  parser,
  metadata: { name: "mytool" },
});

// Simple string-based API
const result1 = run(prog, {
  help: "option", // Adds --help option only
});

const result2 = run(prog, {
  help: "command", // Adds help subcommand only
});

const result3 = run(prog, {
  help: "both", // Adds both --help and help command
});

// No help (default) - simply omit the help option
const result4 = run(prog, {});
```

### Version system options

Enable built-in version functionality with flexible configuration:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({ name: option("-n", "--name", string()) });
const prog = defineProgram({
  parser,
  metadata: { name: "mytool", version: "1.0.0" },
});

// Simple string-based API (uses default "option" mode)
const result1 = run(prog, {
  version: prog.metadata.version, // Adds --version option only
});

// Advanced object-based API
const result2 = run(prog, {
  version: {
    value: prog.metadata.version!,
    option: true, // Adds --version option only
  },
});

const result3 = run(prog, {
  version: {
    value: prog.metadata.version!,
    command: true, // Adds version subcommand only
  },
});

const result4 = run(prog, {
  version: {
    value: prog.metadata.version!,
    command: true, // Adds both --version and version command
    option: true,
  },
});

// No version (default) - simply omit the version option
const result5 = run(prog, {});
```

### Shell completion

_This API is available since Optique 0.6.0._

Enable shell completion support for Bash, zsh, fish, PowerShell, and Nushell with simple configuration. When completion is enabled, the `run()` function automatically handles completion script generation and runtime completion requests:

```ts
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string, choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  format: option("-f", "--format", choice(["json", "yaml"])),
  input: argument(string()),
});

const config = run(parser, {
  completion: "both", // "command" | "option" | "both"
});
```

### Completion configuration

The `command` and `option` properties control how completion is triggered:

`command: true` : Completion via subcommand (`myapp completion bash`)

`option: true` : Completion via option (`myapp --completion bash`)

Both can be enabled simultaneously.

### Command name customization

By default, the completion command is named `completion` and the option is `--completion`. You can customize the command name by passing a configuration object:

```ts
import { object } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = object({});

const config = run(parser, {
  completion: {
    command: { names: ["completions"] }, // Use "completions" command name
    option: true,
  },
});
```

To register multiple command names (e.g., both singular and plural), pass an array. Additional names after the first are hidden from help output by default:

```ts
import { object } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = object({});

const config = run(parser, {
  completion: {
    command: { names: ["completion", "completions"] },
    option: true,
  },
});
```

### Completion error messages

_This API is available since Optique 1.4.0._

Use the object form of `completion` to customize errors for a missing or unsupported shell. Both the option and subcommand forms use these messages:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { run } from "@optique/run";

run(object({}), {
  completion: {
    command: true,
    option: true,
    errors: {
      missingShell: message`Select a shell for completion.`,
      unsupportedShell: (shell, availableShells) =>
        message`Cannot complete for ${shell}. Choose from ${availableShells.join(", ")}.`,
    },
  },
});
```

`missingShell` accepts a [`Message`](#structured-messages). `unsupportedShell` accepts either a `Message` or a callback receiving the requested shell name and the available shell names, including custom shells. The callback runs only for an unsupported shell. Omitted fields keep their default messages.

The same settings work with the Core `runParser()`/`runWith()` families and [`runProgram()`](#command-discovery). Core runners pass the chosen message to `onError`; _@optique/run_ and _@optique/discover_ render it on stderr and report the exit code through `onExit`.

Users can generate and install completion scripts:

```bash
myapp completion bash > ~/.bashrc.d/myapp.bash
source ~/.bashrc.d/myapp.bash
```

```zsh
myapp completion zsh > ~/.zsh/completions/_myapp
```

```fish
myapp completion fish > ~/.config/fish/completions/myapp.fish
```

```powershell
myapp completion pwsh > myapp-completion.ps1
```

```nushell
myapp completion nu | save myapp-completion.nu
source myapp-completion.nu
```

Shell completion works automatically with all parser types and value parsers, providing intelligent suggestions based on your parser structure. For detailed information, see the [_Shell completion_ section](#shell-completion).

### Meta-command grouping

_This API is available since Optique 0.10.0._

By default, meta-commands (help, version, completion) appear alongside user-defined commands in help output. You can place them under titled sections by specifying a `group` option. Commands sharing the same group name are merged into a single section:

```ts
import { object } from "@optique/core/constructs";
import { command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { or } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = or(
  command(
    "serve",
    object({
      type: constant("serve"),
      port: option("-p", "--port", string()),
    }),
  ),
  command(
    "build",
    object({
      type: constant("build"),
      output: option("-o", "--output", string()),
    }),
  ),
);

const config = run(parser, {
  help: { command: { group: "Other" }, option: true },
  version: { value: "1.0.0", command: { group: "Other" }, option: true },
  completion: { command: { group: "Other" }, option: true },
});
```

This produces help output with a separated “Other:” section:

```text
Usage: myapp <command>

Commands:
  serve
  build

Other:
  help
  version
  completion SHELL
```

The `group` option is available on both `command` and `option` sub-configs. You can also group only some meta-commands while leaving others ungrouped.

#### Section merging

When a meta-command's `group` name matches an existing section in the user parser, the two sections are automatically merged into one. For example, if the user parser creates a “Commands” section and the help command is also assigned `group: "Commands"`, they appear together:

```ts
import { group } from "@optique/core/constructs";
import { command, constant } from "@optique/core/primitives";
import { or } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = group(
  "Commands",
  or(command("serve", constant("serve")), command("build", constant("build"))),
);

const config = run(parser, {
  help: { command: { group: "Commands" }, option: true },
  version: { value: "1.0.0", option: true },
});
```

This produces a single “Commands:” section containing both user and meta commands. Similarly, multiple `group("X", …)` combinators in the user parser that share the same name are merged into a single “X:” section.

### Default value display

Both runner functions support displaying default values in help text when options or arguments are created with `withDefault()`:

```ts
import { object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  name: option("-n", "--name", string()),
  port: withDefault(option("-p", "--port", integer()), 3000),
  format: withDefault(option("-f", "--format", string()), "json"),
});

const config = run(parser, {
  showDefault: true, // Shows: --port [3000], --format [json]
});

// Custom formatting
const config2 = run(parser, {
  showDefault: {
    prefix: " (default: ",
    suffix: ")",
  }, // Shows: --port (default: 3000), --format (default: json)
});
```

Default values are automatically dimmed when colors are enabled, making them visually distinct from the main help text.

When a default, choices, alias, or environment heading does not fit after the description, it continues on the next line without its leading separator whitespace. Width validation uses that trimmed heading too. If the description column is empty, the trimmed heading starts there without an extra line break.

### Choice display

_This API is available since Optique 0.10.0._

Both runner functions support displaying valid choices in help text when options or arguments use the `choice()` value parser:

```ts
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  name: option("-n", "--name", string()),
  format: option("-f", "--format", choice(["json", "yaml", "xml"])),
  level: argument(choice(["debug", "info", "warn", "error"])),
});

const config = run(parser, {
  showChoices: true, // Shows: --format (choices: json, yaml, xml)
});

// Custom formatting
const config2 = run(parser, {
  showChoices: {
    prefix: " {",
    suffix: "}",
    label: "",
  }, // Shows: --format {json, yaml, xml}
});

// Limit displayed choices
const config3 = run(parser, {
  showChoices: {
    maxItems: 3, // Shows first 3 choices, then "..."
  },
});
```

Choice values are automatically dimmed when colors are enabled, making them visually distinct from the main help text. Both `showDefault` and `showChoices` can be enabled simultaneously.

### Alias display

_This API is available since Optique 1.4.0._

Command [aliases](#command-aliases) are hidden from help output by default. Use `showAliases` to list them next to each command in command lists:

```ts
import { object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { command } from "@optique/core/primitives";
import { run } from "@optique/run";

const parser = or(
  command("install", object({}), {
    aliases: ["i", "add"],
    description: message`Install a package.`,
  }),
  command("remove", object({}), {
    aliases: ["rm"],
    description: message`Remove a package.`,
  }),
);

const config = run(parser, {
  showAliases: true, // Shows: install  Install a package. (aliases: i, add)
});

// Custom formatting
const config2 = run(parser, {
  showAliases: {
    prefix: " [",
    suffix: "]",
    label: "aka ",
  }, // Shows: install  Install a package. [aka i, add]
});
```

The runner option is a fallback: a command's own `showAliases` option wins in both directions, so individual commands can opt in while the runner option is off, or opt out while it is on. Usage lines keep showing only canonical command names.

The option is accepted by `run()`, its sync and async variants, the core runner functions, and `runProgram()` from _@optique/discover_, where root command lists spell aliases as full command paths such as `remote a`. It also applies to `aboveError: "help"`. Aliases are dimmed when colors are enabled; customize this with `theme.annotationStyles.aliases`.

### Environment display

_This API is available since Optique 1.4.0._

Use `showEnvironment` to display the names declared by `bindEnv()`. `true` selects inline annotations such as `[env: APP_LOG_LEVEL]`; `{ placement: "section" }` selects an Environment section; and `{ placement: "both" }` selects both. The default is `false`, preserving existing output. A `sectionTitle` property customizes the automatic heading.

The option is accepted by `run()`, its sync and async variants, the core runner functions, and `runProgram()` from _@optique/discover_. It also applies to `aboveError: "help"`, while usage-only error output is unchanged. The generated section comes after the regular sections and before examples; it is not passed to `sectionOrder`.

Environment annotations use the existing `envVar` theme formatter and can have their surrounding style customized with `theme.annotationStyles.environment`. With colors enabled, the annotation style is dim by default. An explicit `messageFormatter` also receives the structured environment-name terms.

The structured page passed to `help.onShow` contains `DocEntry.envVars`, without an extra environment section. Custom renderers can call `deriveEnvironmentSection()`. The page also contains `environmentBindings` for independent environment purposes, with hidden records removed. Env-only bindings such as `bindEnv(fail(), ...)` appear in a fallback Environment section even with `showEnvironment: true`. A name with any visible CLI reference stays inline in this mode. Use `section` or `both` to show all purposes and references.

### Rich documentation support

_This API is available since Optique 0.4.0._

Both runner functions support adding rich documentation to help text. The recommended approach is to bundle metadata with your parser using the `Program` interface:

```ts
import { defineProgram } from "@optique/core/program";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { run } from "@optique/run";

const parser = object("Options", {
  input: option("-i", "--input", string()),
  output: option("-o", "--output", string()),
});

const prog = defineProgram({
  parser,
  metadata: {
    name: "myapp",
    version: "1.0.0",
    brief: message`A powerful file processing tool`,
    description: message`This utility processes files with various transformations.

Supports multiple input formats including JSON, YAML, and plain text. Output can be customized with different formatting options.`,
    footer: message`Examples:
  myapp -i data.json -o result.txt
  myapp --input config.yaml --output processed.json

For more information, visit: https://example.com/docs
Report bugs at: https://github.com/user/myapp/issues`,
  },
});

const config = run(prog, {
  help: "option",
  version: prog.metadata.version,
});
```

The documentation fields appear in the following order in help output:

```text
A powerful file processing tool
Usage: myapp -i/--input STRING -o/--output STRING

This utility processes files with various transformations.

Supports multiple input formats including JSON, YAML, and plain text. Output can be
customized with different formatting options.

Options:
  -i, --input STRING
  -o, --output STRING

Examples:
  myapp -i data.json -o result.txt
  myapp --input config.yaml --output processed.json

For more information, visit: https://example.com/docs

Report bugs at: https://github.com/user/myapp/issues
```

These same fields also appear when errors are displayed with `aboveError: "help"`, providing context even when parsing fails. The user-provided documentation takes precedence over any documentation generated from parser structure.

### Automatic help sections

_This feature is available since Optique 1.4.0._

Pass `helpSections: { commands: "Commands", options: "Options" }` to `run()`, `runParser()`, or their sync, async, and context-aware variants to group untitled command and option entries. The grouping applies only when the current help page contains a visible command. Leaf pages with no command entries receive no automatic headings. See the [cookbook example](#command-and-option-headings-in-help).

Both labels are optional. For example, `{ commands: "Commands" }` labels only the command list; option entries remain untitled. Labels have no default language. Omit the setting or pass `{}` to keep the existing output. Supplied labels are validated before parsing, even if no help is requested: empty, whitespace-only, or control-character-containing labels throw `TypeError`.

Explicit section titles from `group()`, labeled `object()`/`merge()`, or a meta entry's `group` setting are preserved. If an automatic title matches an existing title, its entries are appended to that section. Otherwise a new section is placed where the untitled entries came from. Command sections are created before option sections, followed by any untitled remainder; the usual [`sectionOrder`](#section-ordering) then determines their display order. Using the same label for commands and options gives one section with commands first. Matching a command label to an existing option section gives a mixed section.

Built-in help, version, and completion entries take part too. For example, `help: "both"` adds a visible `help` command, so it can trigger automatic headings even when the user parser has no commands. Commands hidden from documentation do not trigger grouping; commands hidden only from usage do.

Arguments and passthrough entries stay untitled. Under the default section order they can appear between `Commands:` and `Options:`. Explicit groups also keep their titles on leaf pages; this setting does not remove them.

Grouping applies to full help printed above errors with `aboveError: "help"`. The core runner's `help.onShow()` callback receives the grouped `DocPage`, so formatting it again reproduces the sections. Raw `getDocPage()` results and standalone `formatDocPage()` calls are unaffected. Man pages use their own section headings and do not use this setting.

### Section ordering

_This feature is available since Optique 1.0.0._

By default, help output sections are sorted in a type-aware order: sections containing only commands appear first, followed by sections with a mix of commands and options, and finally sections containing only options, flags, and arguments. Within each group, the original relative order among sections is preserved (stable sort).

This default order resolves the problem where titled command sections (e.g., `Other:` with subcommands) incorrectly appeared after titled option sections (e.g., `Global:` with `--verbose`) in help output.

You can override the sort order by providing a `sectionOrder` comparator to `runParser()` or `run()`:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";
import type { DocSection } from "@optique/core/doc";

const parser = object("Options", {
  output: option("-o", "--output", string()),
});

run(parser, {
  programName: "myapp",
  help: "option",
  // Sort sections alphabetically by title
  sectionOrder: (a: DocSection, b: DocSection) => (a.title ?? "").localeCompare(b.title ?? ""),
});
```

The comparator receives two `DocSection` objects and returns a number: negative to place `a` before `b`, positive to place `a` after `b`, or `0` to preserve their original relative order.

### Error handling behavior

When the corresponding features are enabled, the _@optique/run_ `run()` function automatically:

- Prints usage information and error messages to stderr
- Exits with code `0` for help, version, and completion requests
- Exits with code `1` (or custom) for parse errors
- Never returns on errors by default (calls `process.exit()`)

On Node.js and Bun on POSIX systems, when standard output or standard error is a pipe or a file, the default writers write directly to its file descriptor and wait until the whole text has been written before the process exits. This keeps large help pages, completion scripts, and error messages intact when they are piped into a slow reader, but it also means the runner blocks while the reader is behind. Terminals, Windows, and Deno (whose streams do not lose output on exit) keep using the stream's `write()` method. Output that your own code has already queued in `process.stdout` or `process.stderr` is not flushed before exiting.

You can override this process integration by injecting custom handlers:

- `stdout`: controls where help/version/completion output is written
- `stderr`: controls where parse/completion errors are written
- `onExit`: controls how exits are handled (`0` for help/version, `errorExitCode` for errors)

This is useful for embedding and testing, where calling `process.exit()` is undesirable.

```ts
import { object } from "@optique/core/constructs";
import { run } from "@optique/run";

const parser = object({});

let output = "";
let errorOutput = "";
let exitCode = -1;

try {
  run(parser, {
    args: ["--help"],
    programName: "myapp",
    help: "option",
    stdout: (text) => {
      output += `${text}\n`;
    },
    stderr: (text) => {
      errorOutput += `${text}\n`;
    },
    onExit: (code) => {
      exitCode = code;
      throw new Error("EXIT");
    },
  });
} catch {
  // expected in tests
}
```

Tests rarely need to assemble those handlers by hand. The `captureRun()` helper from _@optique/testing/run_ packages exactly this pattern, returning the captured output and exit code instead of writing to process streams. See [_Testing_](#testing) for the rest of the testing helpers.

### Piped application output on Bun

On affected Bun versions, importing _@optique/run_ can cause large `console.log()` output to be silently truncated when piped to another process. Parsing can succeed and the application can exit naturally with code `0` while still losing output. [Bun issue #36419] reports this behavior on macOS arm64 with Bun 1.3.14 and 1.4.2.

Large `console.error()` output to piped stderr is affected too; [Bun PR #43868] includes tests for both `console.log()` and `console.error()`.

Accessing `process.stdout` or `process.stderr` makes the corresponding pipe nonblocking, and Bun's native console writer can drop the unwritten remainder when the pipe is full. In tests with Bun 1.3.14, importing `node:process` alone was enough to trigger the problem. _@optique/run_ imports that module and reads stdout's terminal capabilities. Setting `colors` and `maxWidth` explicitly to skip TTY detection does not avoid the import's effect.

Write application data through `process.stdout.write()` instead of `console.log()`, then let the process exit naturally:

```ts
import { object } from "@optique/core/constructs";
import { run } from "@optique/run";
import process from "node:process";

const parser = object({});
const result = run(parser);
process.stdout.write(`${JSON.stringify(result)}\n`);
```

For diagnostics, use `process.stderr.write()` instead of `console.error()` and let the process exit naturally.

If your application code must call `process.exit()`, wait for the completion callbacks of all pending stdout/stderr writes first. For example, when this is the only pending write:

```ts
import process from "node:process";

const result = { data: "x".repeat(200_000) };
await new Promise<void>((resolve, reject) => {
  process.stdout.write(`${JSON.stringify(result)}\n`, (error) => {
    if (error != null) reject(error);
    else resolve();
  });
});
process.exit(0);
```

An arbitrary delay is not a flush guarantee. Waiting after `console.log()` or `console.error()` cannot recover bytes that Bun has already dropped.

Custom `stdout`/`stderr` handlers must finish writing synchronously before returning when using the default `onExit`: the runner invokes it immediately after an output handler returns. The `onExit` hook is synchronous and cannot await writes. To use asynchronous custom writers, record their completion promises and throw an exception carrying the exit code from `onExit`. Catch that exception outside the runner, await the recorded promises, then call `process.exit()` with that code. Optique's default writers have the behavior described in [Error handling behavior](#error-handling-behavior).

The upstream fix was merged in [Bun PR #43868]. Check whether your Bun release includes it before relying on piped console output.

[Bun issue #36419]: https://github.com/oven-sh/bun/issues/36419
[Bun PR #43868]: https://github.com/oven-sh/bun/pull/43868

## Async parser execution

_This API is available since Optique 0.9.0._

Parsers in Optique can be either synchronous or asynchronous. The mode is tracked at compile time through the `mode` property and the `Mode` type parameter. When any component of a parser (such as a value parser) is async, the entire composite parser becomes async.

### Using `parseAsync()` and `suggestAsync()`

For parsers that may be async, use the explicit async functions:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { object } from "@optique/core/constructs";
import { parseAsync, suggestAsync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

// A custom async value parser
function apiKey(): ValueParser<"async", string> {
  return {
    mode: "async",
    metavar: "KEY",
    placeholder: "",
    async parse(input: string): Promise<ValueParserResult<string>> {
      // Validate API key against remote service
      const response = await fetch(
        `https://api.example.com/validate?key=${encodeURIComponent(input)}`,
      );
      if (!response.ok) {
        return { success: false, error: message`Invalid API key.` };
      }
      return { success: true, value: input };
    },
    format: (v) => v,
  };
}

const parser = object({
  key: option("--api-key", apiKey()),
  name: option("-n", "--name", string()),
});

// parseAsync() returns a Promise
const result = await parseAsync(parser, ["--api-key", "abc123", "-n", "test"]);

if (result.success) {
  console.log(`Using key for ${result.value.name}.`);
}

// suggestAsync() also returns a Promise
const suggestions = await suggestAsync(parser, ["--"]);
```

### Sync-only functions

For parsers that are guaranteed to be sync, you can use the sync-only variants which provide direct return values without `Promise` wrappers:

```ts
import { object } from "@optique/core/constructs";
import { parseSync, suggestSync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";

// A parser using only sync value parsers
const parser = object({
  name: option("-n", "--name", string()),
  port: option("-p", "--port", integer()),
});

// parseSync() returns directly (no Promise)
const result = parseSync(parser, ["--name", "server", "--port", "8080"]);

// suggestSync() also returns directly
const suggestions = suggestSync(parser, ["--"]);
```

The generic `parse()` and `suggest()` functions automatically return the appropriate type based on the parser's mode:

```ts
import { object } from "@optique/core/constructs";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const syncParser = object({
  name: option("-n", "--name", string()),
});

// Returns Result<T> directly for sync parsers
const result = parse(syncParser, ["--name", "test"]);
```

For more details on creating async value parsers, see the [_Async value parsers_](#async-value-parsers) section.

### Documentation page generation

The `getDocPage()` function extracts documentation information from a parser for generating help text. Like other functions, it has sync and async variants:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { object } from "@optique/core/constructs";
import { getDocPage, getDocPageSync, getDocPageAsync } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

function apiKey(): ValueParser<"async", string> {
  return {
    mode: "async",
    metavar: "KEY",
    placeholder: "",
    async parse(input: string): Promise<ValueParserResult<string>> {
      return { success: true, value: input };
    },
    format: (v) => v,
  };
}
// Sync parser - use getDocPageSync() or getDocPage()
const syncParser = object({
  name: option("-n", "--name", string()),
});
const syncDoc = getDocPageSync(syncParser);
const syncDoc2 = getDocPage(syncParser); // Also returns directly

// Async parser - use getDocPageAsync() or await getDocPage()
const asyncParser = object({
  key: option("--api-key", apiKey()),
  name: option("-n", "--name", string()),
});
const asyncDoc = await getDocPageAsync(asyncParser);
const asyncDoc2 = await getDocPage(asyncParser); // Returns Promise
```

`getDocPageSync()` : Only accepts sync parsers. Returns `DocPage | undefined` directly.

`getDocPageAsync()` : Accepts any parser (sync or async). Always returns `Promise<DocPage | undefined>`.

`getDocPage()` : The generic function that returns the appropriate type based on the parser's mode.

### Using `runSync()` and `runAsync()`

_This API is available since Optique 0.9.0._

The _@optique/run_ package also provides explicit sync/async variants of the `run()` function:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

function apiKey(): ValueParser<"async", string> {
  return {
    mode: "async",
    metavar: "KEY",
    placeholder: "",
    async parse(input: string): Promise<ValueParserResult<string>> {
      return { success: true, value: input };
    },
    format: (v) => v,
  };
}
const args = ["--api-key", "abc123", "-n", "test"];
import { run, runSync, runAsync } from "@optique/run";

// Sync parser with runSync() - returns directly
const syncParser = object({
  name: option("-n", "--name", string()),
});
const syncResult = runSync(syncParser, { args });

// Async parser with runAsync() - returns Promise
const asyncParser = object({
  key: option("--api-key", apiKey()),
  name: option("-n", "--name", string()),
});
const asyncResult = await runAsync(asyncParser, { args });
```

`runSync()` : Only accepts sync parsers. Returns the parsed value directly. Provides a compile-time error if you pass an async parser.

`runAsync()` : Accepts any parser (sync or async). Always returns a `Promise`. Use this when working with parsers that may contain async value parsers.

`run()` : The generic function that automatically returns the appropriate type based on the parser's mode. For sync parsers it returns directly; for async parsers it returns a `Promise`.

### Source context support

_This API is available since Optique 1.0.0._

The `run()`, `runSync()`, and `runAsync()` functions support source contexts for integrating external data sources like configuration files and environment variables. Pass a `contexts` array to enable automatic annotation collection, with two-phase parsing only when needed:

```ts
import { z } from "zod";
import { createConfigContext, bindConfig } from "@optique/config";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

const configSchema = z.object({
  host: z.string().optional(),
  port: z.number().optional(),
});

const configContext = createConfigContext({ schema: configSchema });

const parser = object({
  config: optional(option("-c", "--config", string())),
  host: bindConfig(option("--host", string()), {
    context: configContext,
    key: "host",
    default: "localhost",
  }),
  port: bindConfig(option("--port", integer()), {
    context: configContext,
    key: "port",
    default: 3000,
  }),
});

const result = await runAsync(parser, {
  contexts: [configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});
```

When `contexts` is provided, the runner delegates to `runWith()` (or `runWithSync()` for sync parsers) from `@optique/core/facade`, which handles single-pass and two-pass contexts automatically and performs two-phase parsing only when needed. In two-phase runs, each two-pass context's phase-two annotations replace that same context's phase-one contribution for the final parse, so returning an empty object from `getAnnotations({ phase: "phase2", parsed })` clears that context's earlier annotations. Context-specific options like `getConfigPath` are passed through to the contexts via the `contextOptions` property.

For more details on config file integration, see the config file integration guide.

## Type inference with `InferValue<T>`

The `InferValue<T>` utility type extracts the result type from any parser, enabling type-safe code when working with parser results programmatically.

```ts
import { object, or } from "@optique/core/constructs";
import type { InferValue, Parser } from "@optique/core/parser";
import { command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

// Complex parser with union types
const parser = or(
  command(
    "start",
    object({
      type: constant("start"),
      port: option("-p", "--port", string()),
    }),
  ),
  command(
    "stop",
    object({
      type: constant("stop"),
      force: option("--force"),
    }),
  ),
);

// InferValue extracts the union type automatically
type Config = InferValue<typeof parser>;

function handleConfig(config: Config) {
  if (config.type === "start") {
    // TypeScript knows this is the start command
    console.log(`Starting on port ${config.port || "default"}.`);
  } else {
    // TypeScript knows this is the stop command
    console.log(`Stopping ${config.force ? "forcefully" : "gracefully"}.`);
  }
}
```

`InferValue<T>` is particularly useful when:

- Creating functions that work with parser results
- Building generic utilities around parsers
- Extracting types for external APIs or storage

## When to use each approach

Choose your execution strategy based on your application's needs.

For guidance on whether to use `Program` objects or pass metadata directly, see [_Bundling parsers with metadata_](#bundling-parsers-with-metadata).

### Use `parse()` when:

- _Testing parsers_: You need to inspect parsing results in tests, which the `parseArgs()` and `parseArgsSync()` helpers from _@optique/testing/parser_ wrap for you
- _Complex integration_: Parsing is part of a larger application flow
- _Custom error handling_: You need application-specific error recovery
- _Multiple attempts_: You want to try different parsers or arguments
- _Reusable components_: Building parser components for use in libraries
- _Environment constraints_: Running without `process` (browsers, web workers)

### Use `runParser()` from `@optique/core/facade` when:

- _Framework integration_: Working with web frameworks or custom runtimes
- _Library development_: Building CLI libraries for other applications
- _Custom I/O_: You need non-standard input/output handling
- _Controlled exit_: The application manages its own lifecycle
- _Non-CLI contexts_: Building tools that embed a CLI interface in a larger app

### Use `run()` from `@optique/run` when:

- _Standalone CLIs_: Building command-line applications for Node.js, Bun, or Deno
- _Rapid prototyping_: You want to get a CLI running quickly
- _Standard behavior_: Your application follows typical CLI conventions
- _Batteries-included_: You want automatic argument extraction, terminal detection, and process exit handling

The progression from `parse()` to _@optique/run_'s `run()` trades control for convenience. Start with the highest-level approach that meets your needs, then move to lower-level functions only when you need the additional control.

## Custom terminal presentation

_This API is available since Optique 1.3.0._

Pass `theme` to customize semantic roles throughout help, usage, and errors. Pass `messageFormatter` to replace message rendering while retaining the runner's output streams, exit handling, and structured error callbacks. These options also work with context-aware runners and `runProgram()`. An explicit `messageFormatter` overrides the theme for message content; non-message roles still use the theme.

See [terminal themes and formatter injection](#terminal-themes) for examples, fragment composition, and the width/quoting contract.

# Extending Optique with runtime context

> [!NOTE] Most users do not need this page. If you are using _@optique/env_, _@optique/config_, or _@optique/inquirer_, those packages handle source context integration for you. This page is for developers who want to build custom integrations or understand the internals.

This guide explains how to extend Optique parsers with runtime context. Optique provides two complementary systems for this purpose:

- _Annotations_: A low-level primitive for passing runtime data to parsers
- _Source context_: A high-level system for composing multiple data sources with automatic priority handling

Together, these systems enable advanced use cases like config file fallbacks, environment variable integration, and shared context across parsers.

## Introduction

Optique parsers typically operate in isolation, processing only command-line arguments. However, real-world CLI applications often need access to external runtime data that is not part of the command-line arguments:

- _Configuration files_: A parser might fall back to values from a config file whose path is determined by another option
- _Environment variables_: Options might have defaults from environment variables (e.g., `MYAPP_HOST` for `--host`)
- _Shared context_: Multiple parsers might need access to common runtime data such as user preferences or locale settings

The challenge is that this external data often becomes available only during parsing (for example, the config file path is only known after parsing `--config`), but parsers need access to it during their execution.

Optique solves this with two systems:

- Use _annotations_ when you need direct, low-level control over how runtime data flows through parsers
- Use _source context_ and `runWith()` when you need to compose multiple data sources with clear priority ordering

### Which system to use

If you are building a new data source (for example, a remote key–value store or a secrets manager), start with _source contexts_. They handle two-phase parsing, priority ordering, and cleanup automatically. Use _annotations_ directly only if you need to inject runtime data into a parser without the source context lifecycle, or if you are implementing a source context yourself.

## The annotations system

Optique's _annotations system_ allows you to attach runtime data to a parsing session. This data flows through the parser state and can be accessed during both `parse()` and `complete()` phases.

### Key design principles

- _Non-invasive_: Fully backward compatible, existing parsers work unchanged
- _Symbol-keyed_: Packages use unique symbols to avoid naming conflicts
- _Type-safe_: Full TypeScript support for accessing typed annotation data
- _Opt-in_: Only parsers that need annotations access them
- _Low-level primitive_: Exposed only in low-level APIs (`parse()`, `parseSync()`, `parseAsync()`), not in high-level APIs like `runParser()` or `run()`

## Basic usage

### Defining annotation keys

Each package should define its own annotation key using a unique symbol:

```ts
// In your package
const configDataKey = Symbol.for("@myapp/config");
```

> [!TIP] Use the `Symbol.for()` constructor with a namespaced string to create globally unique symbols. The namespace should match your package name to avoid conflicts with other packages.

### Passing annotations

Annotations are passed to parsing functions via the `ParseOptions` parameter. The third argument to `parse()` accepts an `annotations` object where each key is a symbol and each value is the data you want to make available during parsing:

```ts
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = option("--name", string());
const configDataKey = Symbol.for("@myapp/config");
const configData = { defaultName: "Alice" };

const result = parse(parser, ["--name", "Bob"], {
  annotations: {
    [configDataKey]: configData,
  },
});
```

In this example, we attach a `configData` object containing default values. Custom parsers can later retrieve this data and use it as a fallback when command-line arguments are not provided.

> [!NOTE] An annotations object with no own symbol keys (e.g., the empty record `{}`) is treated as equivalent to omitting the `annotations` option entirely. Parser state is left untouched in that case, so callers can safely pass a computed annotations object without worrying about paying a state-cloning cost when it happens to be empty.

### Accessing annotations

Inside a parser, you can retrieve annotations using the `getAnnotations()` helper function. This function extracts the annotations object from the parser state, which is passed to the parser's `parse()` and `complete()` methods:

```ts
import { getAnnotations } from "@optique/core/annotations";

const configDataKey = Symbol.for("@myapp/config");
function myCustomComplete(state: unknown) {
  const annotations = getAnnotations(state);
  const configData = annotations?.[configDataKey] as { defaultName: string } | undefined;

  // Use config data for fallback values
  const name = configData?.defaultName ?? "Unknown";
  return { success: true, value: name };
}
```

The function returns `undefined` if no annotations were provided, so always use optional chaining (`?.`) when accessing annotation data. Since annotations are typed as `unknown`, you need to cast them to your expected type.

## Creating custom parsers with annotations

Custom parsers can access annotations during both `parse()` and `complete()` phases. The `complete()` phase is particularly useful for annotations because it runs after all command-line arguments have been processed, allowing you to provide fallback values for missing options.

The following example creates a `configOption()` function that returns a parser looking up values from a configuration object passed via annotations. If the user doesn't provide the option on the command line, the parser falls back to the config file value:

```ts
import type { Parser } from "@optique/core/parser";
import { getAnnotations } from "@optique/core/annotations";
import { type Message, message } from "@optique/core/message";

const configDataKey = Symbol.for("@myapp/config");
function configOption(
  name: string,
  configKey: string,
  required: boolean = false,
): Parser<"sync", string | undefined> {
  return {
    $valueType: [] as const,
    $stateType: [] as const,
    mode: "sync",
    priority: 0,
    usage: [],
    leadingNames: new Set(),
    acceptingAnyToken: false,
    initialState: undefined,

    parse: (context) => ({
      success: true,
      next: { ...context, buffer: [] },
      consumed: [],
    }),

    complete: (state) => {
      // Try to get value from annotations
      const annotations = getAnnotations(state);
      const configData = annotations?.[configDataKey] as Record<string, string> | undefined;

      const value = configData?.[configKey];

      if (value === undefined && required) {
        return {
          success: false,
          error: message`Missing required option ${name} and no config fallback.`,
        };
      }

      return { success: true, value };
    },

    suggest: () => [],
    getDocFragments: () => ({ fragments: [] }),
  };
}
```

Here, `mode` is a real runtime field that Optique reads to decide whether the parser runs synchronously or asynchronously. By contrast, `$valueType` and `$stateType` are type markers for inference and do not carry meaningful runtime information.

The key insight here is that `complete()` receives the accumulated parser state, which includes any annotations passed to `parse()`. By calling `getAnnotations(state)`, the parser can access the configuration data and use it as a fallback. The `required` parameter controls whether a missing value (both from CLI and config) should be treated as an error.

Custom parsers must implement two metadata properties. `leadingNames` enables `runParser()` to detect collisions with built-in meta features (help, version, completion), while `acceptingAnyToken` controls parser composition semantics:

`leadingNames` : The set of fixed tokens that this parser accepts at `argv[0]`. Include every command name, option name, or literal value that the parser matches as its first token. If the parser accepts _any positional_ token (like `argument()`), use an empty set and set `acceptingAnyToken` instead. Built-in combinators compute this automatically.

`acceptingAnyToken` : Set to `true` when the parser unconditionally consumes the first positional token regardless of its value. This tells shared-buffer compositions (`tuple()`, `object()`, etc.) that sibling parsers with equal or lower priority cannot match at the same position for positional (non-option) tokens. Most custom parsers should set this to `false`.

### Helper modules for custom parsers

Optique exposes a few low-level helper modules for custom parser authors:

- `@optique/core/context`: Implement `SourceContext` when runtime data should be collected outside the parser itself and injected through `runWith()`.
- `@optique/core/annotations`: Read annotation-bearing parser state with `getAnnotations()`.
- `@optique/core/extension`: Coordinate parser traits and source-aware wrapper behavior with `defineTraits()`, `getTraits()`, `injectAnnotations()`, `inheritAnnotations()`, `isInjectedAnnotationState()`, `unwrapInjectedAnnotationState()`, `withAnnotationView()`, `dispatchByMode()`, `mapModeValue()`, `wrapForMode()`, `inheritOptionScope()`, `delegateSuggestNodes()`, and `mapSourceMetadata()`, `defineEmptyInputBehavior()`, `getEmptyInputBehavior()`, and `inheritEmptyInputBehavior()`.
- `@optique/core/fluent`: Decorate a custom parser with method-style modifier helpers using `fluent()` when you want it to support calls such as `.map()` and `.optional()` without making those methods part of the base `Parser` contract.

Most custom parsers only need `annotations` and `context`. The `extension` helpers are intended for parser wrappers that need to preserve annotation state or participate in source-backed completion and suggestion flows.

`inheritsAnnotations` : Use this trait when your parser rebuilds child state and needs parent annotations injected into that rebuilt state.

`completesFromSource` : Use this trait when your parser can still produce a completion result from a non-CLI source value even when it consumed no CLI input.

`requiresSourceBinding` : Use this trait when annotation-only primitive states should count as completable only when they came from a nested source-bound parser.

### Provisional results

When a custom parser succeeds in `parse()` without consuming any input (returning `consumed: []`), but is not yet fully resolved (e.g., it resolved a discriminator to select a branch, but the branch itself still needs input), set `provisional: true` on the parse result. This signals to outer combinators like `or()` that the success is tentative and should not be treated as a definitive zero-consumed fallback:

```ts
return {
  success: true,
  provisional: true,
  next: context,
  consumed: [],
};
```

Most custom parsers do _not_ need this flag. It is primarily relevant for construct-level parsers that compose multiple sub-parsers and need to distinguish between “matched without input” (like `constant()`) and “partially resolved, pending more input.”

## Declaring empty-input behavior

_This API is available since Optique 1.4.0._

A custom parser can declare what happens when it receives no arguments with `defineEmptyInputBehavior()` from `@optique/core/extension`. Combinators use these facts to decide whether their usage groups should be optional. They do not execute the parser to discover the facts, and the declaration does not change parsing.

```ts
import type { Parser } from "@optique/core/parser";
import { defineEmptyInputBehavior } from "@optique/core/extension";
import { or } from "@optique/core/constructs";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { formatUsage } from "@optique/core/usage";

const fallback: Parser<"sync", string, undefined> = {
  mode: "sync",
  $valueType: [],
  $stateType: [],
  priority: 0,
  usage: [],
  leadingNames: new Set(),
  acceptingAnyToken: false,
  initialState: undefined,
  parse: (context) => ({ success: true, next: context, consumed: [] }),
  complete: () => ({ success: true, value: "auto" }),
  suggest: () => [],
  getDocFragments: () => ({ fragments: [] }),
};
defineEmptyInputBehavior(fallback, {
  step: "success",
  afterStep: true,
  fromInitial: true,
});
const parser = or(fallback, argument(string({ metavar: "FILE" })));
formatUsage("app", parser.usage); // "app [FILE]"
```

`EmptyInputBehavior` has three optional, read-only fields:

`step` : The result of `parse()` from `initialState` on an empty buffer, with options not terminated: `"success"`, `"provisional"`, or `"failure"`. A provisional step succeeds with `provisional: true`. No tokens can be consumed from an empty buffer, including on failure.

`afterStep` : Whether `complete()` succeeds on the state left by a successful or provisional empty step. Omit it for a failing step.

`fromInitial` : Whether `complete()` succeeds directly from `initialState`.

Completion facts refer to the real completion phase, rather than a parse or suggestion probe. Each omitted field stays unknown. Declare only facts that hold across runtime annotations and source contexts. For example, a source wrapper can declare a known step while leaving completion unknown because a source may be absent or invalid. An option-like parser can declare only `fromInitial` if its empty step is unknown. `or()` still uses `leadingNames` and `acceptingAnyToken` to decide which branches qualify as empty fallbacks.

The declaration is copied and frozen. An empty declaration clears it, and `getEmptyInputBehavior()` returns a frozen copy of the public facts without running the parser or its state getter. Methods, mode, and the initial-state value or getter identity bind the facts to the parser: replacing any of them invalidates the declaration. Object spread does not copy it. Finalize methods before declaring, and keep parsers unchanged after composition, since combinators capture facts and usage when constructed. Changes inside closures or mutable states cannot be detected. State getters must remain cheap, side-effect free, and semantically stable.

A transparent wrapper can call `inheritEmptyInputBehavior(wrapper, inner)` when it preserves all three outcomes:

```ts
import type { Parser } from "@optique/core/parser";
declare const inner: Parser<"sync", string, unknown>;
import { inheritEmptyInputBehavior } from "@optique/core/extension";

const wrapper: typeof inner = {
  ...inner,
  getDocFragments(state, defaultValue) {
    return inner.getDocFragments(state, defaultValue);
  },
};
inheritEmptyInputBehavior(wrapper, inner);
```

A wrapper that changes empty-step or completion behavior must instead read `getEmptyInputBehavior(inner)` and declare only the facts it preserves. Modes must match when inheriting. Internal state information is transferred only when the execution methods and initial-state binding are identical; spreading an initial-state getter snapshots its value and loses that information. A wrapper can preserve a getter with property descriptors or prototype delegation.

State information used to count repetition items remains internal. Thus a public declaration of a successful empty step alone cannot tell `multiple()` whether an item is retained; that outcome stays unknown. The formatting promise remains per usage group, not for the synopsis as a whole.

## Use cases

### Config file fallback pattern

A common pattern is _two-pass parsing_: first parse to extract the config file path, then parse again with the loaded config data as annotations. This is necessary because the config file path itself comes from command-line arguments, creating a chicken-and-egg problem that two-pass parsing solves.

```ts
import { parse } from "@optique/core/parser";
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { optional } from "@optique/core/modifiers";

const configDataKey = Symbol.for("@myapp/config");
// Placeholder for config loading function
declare function loadConfig(path: string): Promise<Record<string, unknown>>;
// First pass: extract config path
const firstPassParser = object({
  config: optional(option("--config", string())),
  // ... other options
});

const firstResult = parse(firstPassParser, process.argv.slice(2));

if (!firstResult.success) {
  console.error(firstResult.error);
  process.exit(1);
}

// Load config file if provided
const configData = firstResult.value.config ? await loadConfig(firstResult.value.config) : {};

// Second pass: parse with config annotations
const finalParser = object({
  config: optional(option("--config", string())),
  name: option("--name", string()),
  port: option("--port", string()),
});

const finalResult = parse(finalParser, process.argv.slice(2), {
  annotations: {
    [configDataKey]: configData,
  },
});
```

The first pass extracts just the `--config` option to determine which file to load. After loading the config file, the second pass runs with the full parser, now with config data available via annotations. Custom parsers for `--name` and `--port` can then fall back to config values when the user doesn't provide them on the command line.

### Environment-based validation

Annotations can provide runtime context that affects validation behavior. For example, you might want stricter validation in production but more permissive rules during development:

```ts
import { getAnnotations } from "@optique/core/annotations";

const envKey = Symbol.for("@myapp/env");
const isDevelopment = true;
// Custom validator that checks against environment
function createEnvironmentValidator() {
  return {
    // ... parser implementation
    complete: (state: unknown) => {
      const annotations = getAnnotations(state);
      const env = annotations?.[envKey] as { isDevelopment: boolean } | undefined;

      // Different validation rules based on environment
      if (env?.isDevelopment) {
        // Allow more permissive values in development
        return { success: true, value: "debug" };
      } else {
        // Stricter validation in production
        return { success: true, value: "error" };
      }
    },
  };
}
```

The caller passes environment information via annotations, and the validator adapts its behavior accordingly. This keeps the validation logic decoupled from how the environment is determined.

### Shared context across parsers

When building complex CLI applications with multiple subcommands or composed parsers, you often need to share common data across all of them. Annotations provide a clean way to inject this shared context once at the top level:

```ts
import { parse } from "@optique/core/parser";
import { object } from "@optique/core/constructs";
import { constant } from "@optique/core/primitives";

const contextKey = Symbol.for("@myapp/context");

const parser = object({
  cmd: constant("test"),
});
const sharedContext = {
  userId: "user123",
  apiUrl: "https://api.example.com",
  features: ["feature-a", "feature-b"],
};

const result = parse(parser, process.argv.slice(2), {
  annotations: {
    [contextKey]: sharedContext,
    // Multiple packages can add their own keys here
  },
});
```

Any parser in the tree can access this shared context without explicit parameter passing. This is particularly useful for feature flags, user session data, or API configuration that many parts of your CLI might need.

## Type safety

Since annotations are stored as `Record<symbol, unknown>`, you need to cast them to your expected types when accessing. Define interfaces for your annotation data and use type assertions:

```ts
import { getAnnotations } from "@optique/core/annotations";

// Define typed annotation key
const configKey = Symbol.for("@myapp/config");

interface ConfigData {
  readonly apiUrl: string;
  readonly timeout: number;
  readonly retries?: number;
}

function parseWithConfig(state: unknown) {
  const annotations = getAnnotations(state);

  // Type assertion for your specific data
  const config = annotations?.[configKey] as ConfigData | undefined;

  if (config) {
    // TypeScript knows the shape of config
    const url: string = config.apiUrl;
    const timeout: number = config.timeout;
    const retries: number | undefined = config.retries;
  }
}
```

The `as ConfigData | undefined` cast tells TypeScript what shape to expect. Always include `undefined` in the union since the annotation might not be present.

For better type safety and to avoid repeating the cast, create a typed helper function:

```ts
import { getAnnotations, type Annotations } from "@optique/core/annotations";

const configKey = Symbol.for("@myapp/config");

interface ConfigData {
  readonly apiUrl: string;
  readonly timeout: number;
}

function getConfigAnnotation(state: unknown): ConfigData | undefined {
  const annotations = getAnnotations(state);
  return annotations?.[configKey] as ConfigData | undefined;
}

// Usage in parser
function myParser(state: unknown) {
  const config = getConfigAnnotation(state);
  // config is typed as ConfigData | undefined
}
```

## Best practices

### Annotation key naming

Use the `Symbol.for()` constructor with a namespaced string that matches your package name:

```ts
// Good: package-namespaced
const myKey = Symbol.for("@myapp/config");
const dataKey = Symbol.for("@mycompany/user-data");

// Avoid: generic names that might conflict
const key = Symbol.for("config");
const data = Symbol.for("data");
```

### Type definitions

Define clear TypeScript interfaces for your annotation data:

```ts
// Define the shape of your annotation data
interface MyAppConfig {
  readonly apiUrl: string;
  readonly timeout: number;
  readonly retries?: number;
}

// Export the key and type together
export const configKey = Symbol.for("@myapp/config");
export type { MyAppConfig };
```

### Error handling

Always handle the case where annotations might not be present:

```ts
import { getAnnotations } from "@optique/core/annotations";

const configKey = Symbol.for("@myapp/config");

interface ConfigData {
  defaultValue: string;
}
function safelyAccessAnnotations(state: unknown) {
  const annotations = getAnnotations(state);

  if (!annotations) {
    // No annotations provided - use sensible defaults
    return "default";
  }

  const config = annotations[configKey] as ConfigData | undefined;

  if (!config) {
    // Annotation key not present - use fallback
    return "fallback";
  }

  // Safe to use config data
  return config.defaultValue;
}
```

### Documentation

Document that your parsers use annotations and which annotation keys they expect:

````ts
/**
 * Creates a parser that validates against API endpoints.
 *
 * This parser requires runtime context via annotations:
 *
 * - `@myapp/api-client`: An API client instance for validation
 *
 * @example
 *   ```typescript
 *   import { parse } from "@optique/core/parser";
 *
 *   const apiKey = Symbol.for("@myapp/api-client");
 *   const result = parse(myParser, args, {
 *     annotations: { [apiKey]: apiClient }
 *   });
 *   ```;
 */
export function createApiParser() {
  // ...
}
````

## Advanced patterns

### Two-pass parsing

The most common pattern is two-pass parsing for config file loading:

```ts
import { parse } from "@optique/core/parser";
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { optional, withDefault } from "@optique/core/modifiers";

declare function loadConfigFile(path: string): Promise<{
  host?: string;
  port?: number;
}>;

const configKey = Symbol.for("@myapp/config");
// Define the main parser
const parser = object({
  config: optional(option("--config", string())),
  host: withDefault(option("--host", string()), "localhost"),
  port: withDefault(option("--port", integer()), 3000),
  input: argument(string()),
});

// First pass: extract config path
const firstPass = parse(parser, process.argv.slice(2));

if (!firstPass.success) {
  console.error(firstPass.error);
  process.exit(1);
}

// Load config file if specified
const configData = firstPass.value.config ? await loadConfigFile(firstPass.value.config) : {};

// Second pass: parse with config annotations
// CLI args override config file values
const finalResult = parse(parser, process.argv.slice(2), {
  annotations: {
    [configKey]: configData,
  },
});

if (!finalResult.success) {
  console.error(finalResult.error);
  process.exit(1);
}

// finalResult.value contains merged CLI + config values
console.log(`Connecting to ${finalResult.value.host}:${finalResult.value.port}`);
```

### Conditional validation based on runtime state

Annotations enable validators that adapt to runtime conditions. This example shows a port validator that enforces different rules based on the deployment environment. In production, only specific whitelisted ports are allowed, while development mode is more permissive:

```ts
import type { ValueParser } from "@optique/core/valueparser";
import { getAnnotations } from "@optique/core/annotations";
import { message } from "@optique/core/message";

const envKey = Symbol.for("@myapp/env");

interface EnvironmentData {
  readonly mode: "development" | "production";
  readonly allowedPorts: readonly number[];
}

function portValidator(): ValueParser<"sync", number> {
  return {
    mode: "sync",
    metavar: "PORT",
    placeholder: 1,

    // Validation using runtime environment data from annotations
    parse: (input: string, state?: unknown) => {
      const port = parseInt(input, 10);
      if (isNaN(port)) {
        return { success: false, error: message`Invalid port number.` };
      }

      const annotations = getAnnotations(state);
      const env = annotations?.[envKey] as EnvironmentData | undefined;

      if (!env) {
        // No environment data - allow any valid port
        return port >= 1 && port <= 65535
          ? { success: true, value: port }
          : { success: false, error: message`Port must be between 1 and 65535.` };
      }

      // Validate against environment-specific allowed ports
      if (!env.allowedPorts.includes(port)) {
        return {
          success: false,
          error: message`Port ${String(port)} is not allowed in ${env.mode} mode.`,
        };
      }

      return { success: true, value: port };
    },

    format: (port: number) => port.toString(),
  };
}
```

The validator first checks for basic validity (is it a number?), then applies environment-specific rules if available. When no environment data is provided, it falls back to accepting any valid port number. This graceful degradation ensures the validator works both with and without annotations.

### Multiple annotation sources

Different packages can use different annotation keys simultaneously:

```ts
import { parse } from "@optique/core/parser";
import { constant } from "@optique/core/primitives";

const configKey = Symbol.for("@myapp/config");
const userKey = Symbol.for("@myapp/user");
const featureKey = Symbol.for("@myapp/features");

const parser = constant("test");
const result = parse(parser, process.argv.slice(2), {
  annotations: {
    [configKey]: { apiUrl: "https://api.example.com" },
    [userKey]: { id: "user123", name: "Alice" },
    [featureKey]: { experimental: true },
  },
});
```

Each package can independently access its own annotation data without interfering with others.

## API reference

### Types from `@optique/core/annotations`

`Annotations` : Type alias for `Record<symbol, unknown>`. Represents the annotation data structure where each key is a symbol and each value can be any type.

`ParseOptions` : Interface containing options for parse functions. Currently has one field: `annotations?: Annotations`.

### Types from `@optique/core/context`

`SourceContextPhase` : Type alias for `"single-pass" | "two-pass"`. Indicates whether a context contributes only its phase-1 annotations or is recollected after a usable first parse pass to refine them.

`SourceContext<TRequiredOptions = void>` : Interface for data sources that provide annotations. The `TRequiredOptions` type parameter specifies additional options that `runWith()` must provide via `contextOptions` when this context is used.

    Members:

     -  `id: symbol` — Unique identifier for the context
     -  `phase: SourceContextPhase` — Required policy declaring whether this
        context is `"single-pass"` or `"two-pass"`
     -  `getAnnotations(request?, options?): Promise<Annotations> | Annotations`
        — Returns annotations to inject into parsing
     -  `getInternalAnnotations?(request, annotations): Annotations | undefined`
        — Optional hook called after `getAnnotations()` to inject additional
        internal annotations (e.g., phase-specific markers).  Returns
        additional annotations to merge, or `undefined` to add nothing.

`SourceContextRequest` : Request object passed to `getAnnotations()` and `getInternalAnnotations()`. A discriminated union based on the `phase` field:

     -  `phase: "phase1"` — Initial annotation collection before the
        first parse pass.
     -  `phase: "phase2"` — Second annotation collection after a usable
        first pass. The `parsed` field holds the first-pass value, which
        may itself be `undefined`.

    Use `ParserValuePlaceholder` in `TRequiredOptions` when the options depend
    on the parser's result type.

`ParserValuePlaceholder` : A placeholder type representing the parser's result value type. Use this in `SourceContext<TRequiredOptions>` when the required options depend on the parser's result type. The `runWith()` function substitutes this placeholder with the actual parser type at the call site.

    ```ts
    import type { SourceContext, ParserValuePlaceholder } from "@optique/core/context";

    // Context that requires getConfigPath with typed parser result
    interface MyContext extends SourceContext<{
      getConfigPath: (parsed: ParserValuePlaceholder) => string | undefined;
    }> {
      // ...
    }
    ```

### Functions from `@optique/core/annotations`

`getAnnotations(state: unknown): Annotations | undefined` : Extracts annotations from parser state. Returns `undefined` if the state does not contain annotations or if the state is not an object.

    ```ts
    import { getAnnotations } from "@optique/core/annotations";

    const myKey = Symbol.for("@myapp/data");
    declare const state: unknown;
    const annotations = getAnnotations(state);
    const myData = annotations?.[myKey];
    ```

    The raw storage protocol for annotations is internal.  Custom parsers
    should read annotations through `getAnnotations()` instead of relying on
    symbol-keyed state properties directly.

### Functions from `@optique/core/extension`

`injectAnnotations(state, annotations)` : Attaches annotations to parser state while preserving Optique's supported state-shape semantics for primitives, arrays, plain objects, and common built-in objects.

`inheritAnnotations(source, target)` : Propagates annotations from an existing state into a replacement state. Useful for wrappers that rebuild child state during `parse()` or `complete()`.

`isInjectedAnnotationState(value)` : Returns whether a value is Optique's injected primitive-state annotation wrapper.

`unwrapInjectedAnnotationState(value)` : Removes that primitive-state wrapper when present.

`withAnnotationView(state, annotations)` : Creates an annotation-aware proxy for non-plain objects whose identity or internal slots should be preserved instead of cloning them.

`dispatchByMode(mode, syncFn, asyncFn)` : Runs sync or async implementations while preserving Optique's mode typing.

`mapModeValue(mode, value, mapFn)` : Maps a mode-wrapped value without changing whether it stays sync or async.

`wrapForMode(mode, value)` : Wraps a plain value or Promise so it matches the parser's execution mode.

`defineTraits(parser, traits)` : Declares stable extension traits on a parser so wrappers can opt into annotation inheritance, source-backed completion, or source-binding-only primitive wrappers without reaching into parser internals.

`getTraits(parser)` : Reads those stable extension traits back from a parser.

`inheritOptionScope(parser, innerParser)` : Preserves the inner parser's reachable option names when a transparent wrapper delegates CLI parsing at the same execution path. Call this when constructing a fresh parser object so conditional branches still reserve single-dash full names before sibling short options consume them.

`delegateSuggestNodes(innerParser, outerParser, state, path, innerState, position?)` : Reuses the wrapped parser's suggest-time runtime nodes while keeping the outer parser's own source metadata node in the final list.

`mapSourceMetadata(parser, mapSource)` : Rewrites only the source capability inside dependency metadata while leaving derived and transform capabilities unchanged.

`defineEmptyInputBehavior(parser, behavior)` : Declares the known, context-independent empty-input outcomes. An empty object clears an earlier declaration; invalid field values raise a `TypeError`. See [declaring empty-input behavior](#declaring-empty-input-behavior).

`getEmptyInputBehavior(parser)` : Returns a frozen public view of valid facts, omitting unknown fields.

`inheritEmptyInputBehavior(wrapper, inner)` : Passes facts to a transparent wrapper that preserves empty-input outcomes. Different execution modes raise a `TypeError`.

### Functions from `@optique/core/facade`

`runWith(parser, programName, contexts, options): Promise<T>` : Runs a parser with multiple source contexts. Automatically handles single-pass and two-pass contexts with two-phase parsing when needed.

    The `options` parameter accepts a `contextOptions` property for any options
    required by the contexts.  For example, if a context specifies
    `TRequiredOptions` with `ParserValuePlaceholder`, you must provide that
    option inside `contextOptions`:

    ```ts
    // If configContext requires getConfigPath
    const result = await runWith(parser, "myapp", [configContext], {
      args: process.argv.slice(2),
      contextOptions: {
        getConfigPath: (parsed) => parsed.config,  // typed from parser!
      },
    });
    ```

`runWithSync(parser, programName, contexts, options): T` : Synchronous variant of `runWith()`. All contexts must return annotations synchronously (not Promises).

`runWithAsync(parser, programName, contexts, options): Promise<T>` : Explicit async variant of `runWith()`. Equivalent to `runWith()`.

`SubstituteParserValue<T, TValue>` : Type utility that substitutes `ParserValuePlaceholder` with the actual parser value type. Used internally by `runWith()` to compute the required options type.

`ExtractRequiredOptions<TContexts, TValue>` : Type utility that extracts and merges required options from an array of source contexts. Returns the intersection of all contexts' required options with `ParserValuePlaceholder` substituted by `TValue`.

## The source context system

While annotations provide low-level control, the _source context_ system offers a higher-level abstraction for composing multiple data sources. This is particularly useful when you need to implement priority-based fallback chains like CLI > environment variables > configuration file > default values.

### What is a source context?

A `SourceContext` is an interface that represents a data source capable of providing annotations to parsers. Each context has:

- A unique `id` symbol for identification
- A `getAnnotations()` method that returns annotations

Here's a simple context that provides environment variables to parsers:

```ts
import type { SourceContext, SourceContextRequest } from "@optique/core/context";

const envContext: SourceContext = {
  id: Symbol.for("@myapp/env"),
  phase: "single-pass",
  getAnnotations() {
    return {
      [Symbol.for("@myapp/env")]: {
        HOST: process.env.MYAPP_HOST,
        PORT: process.env.MYAPP_PORT,
      },
    };
  },
};
```

The `id` symbol identifies this context for debugging and priority resolution. The required `phase` field declares whether the context is `"single-pass"` or `"two-pass"`. This removes the old inference ambiguity between “this context already has some phase-1 data” and “this context still needs phase-2 refinement.” The `getAnnotations()` method returns an object mapping annotation keys to their values. Parsers can then access these values using `getAnnotations()`.

### Single-pass vs two-pass contexts

Contexts can be either _single-pass_ or _two-pass_:

- _Single-pass contexts_ contribute their final annotations before parsing starts (e.g., environment variables)
- _Two-pass contexts_ may contribute phase-1 annotations and then refine them after a usable first parse pass (e.g., config files whose path is determined by a CLI option)

The difference lies in whether `getAnnotations()` needs the parsed result to do its work:

```ts
declare const process: {
  readonly env: Record<string, string | undefined>;
};
declare function loadConfigFile(path: string): Promise<unknown>;
import type { SourceContext, SourceContextRequest } from "@optique/core/context";

// Single-pass context: data is always available
const envContext: SourceContext = {
  id: Symbol.for("@myapp/env"),
  phase: "single-pass",
  getAnnotations() {
    // Returns immediately - no need for parsing results
    return {
      [Symbol.for("@myapp/env")]: process.env,
    };
  },
};

// Two-pass context: needs parsed result to load config
const configContext: SourceContext = {
  id: Symbol.for("@myapp/config"),
  phase: "two-pass",
  async getAnnotations(request?: SourceContextRequest) {
    if (request == null || request.phase === "phase1") return {};

    const parsed = request.parsed as { config?: string } | undefined;
    if (!parsed?.config) return {};

    // Load config file asynchronously
    const data = await loadConfigFile(parsed.config);
    return {
      [Symbol.for("@myapp/config")]: data,
    };
  },
};
```

The single-pass `envContext` reads environment variables directly and doesn't need any parsed values. The two-pass `configContext`, however, needs to know the config file path from the parsed `--config` option before it can load the file. Phase 1 and phase 2 are explicit through `request.phase`, so a real phase-two parsed value of `undefined` is no longer ambiguous.

## Using `runWith()`

The `runWith()` function orchestrates multiple source contexts with automatic priority handling and smart two-phase parsing.

### Basic usage

The `runWith()` function takes a parser, program name, array of contexts, and options. It automatically collects annotations from all contexts, merges them with proper priority handling, and runs the parser:

```ts
import { runWith } from "@optique/core/facade";
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { withDefault } from "@optique/core/modifiers";
import type { SourceContext } from "@optique/core/context";

const envContext: SourceContext = {
  id: Symbol.for("@myapp/env"),
  phase: "single-pass",
  getAnnotations() {
    return {
      [Symbol.for("@myapp/env")]: {
        HOST: process.env.MYAPP_HOST ?? "localhost",
      },
    };
  },
};

const parser = object({
  host: withDefault(option("--host", string()), "localhost"),
  name: argument(string()),
});

const result = await runWith(parser, "myapp", [envContext], {
  args: process.argv.slice(2),
  help: { option: true },
  version: { option: true, value: "1.0.0" },
});
```

The function handles all the complexity of collecting annotations from multiple sources and injecting them into the parsing process. It also supports the same help and version options as `runParser()`.

If a context implements `Symbol.dispose` or `Symbol.asyncDispose`, cleanup does not begin until the full `runWith()` operation has settled. For async parsers, that includes later asynchronous `complete()` work, so contexts remain live for the entire parse/completion lifecycle.

### Priority handling

When using multiple contexts, _earlier contexts have priority over later ones_. This allows you to implement fallback chains naturally:

```ts
// Priority: envContext > configContext
// Environment variables override config file values
const result = await runWith(
  parser,
  "myapp",
  [envContext, configContext], // env has higher priority
  { args: process.argv.slice(2) },
);
```

### Two-phase parsing

When two-pass contexts are present, `runWith()` automatically performs two-phase parsing:

1.  _Phase 1_: Parse with phase-1 annotations from all contexts
2.  _Phase 2_: Call `getAnnotations({ phase: "phase2", parsed })` on two-pass contexts with the parsed result, then parse again with the merged final annotations

For each two-pass context, the phase-2 return value replaces that context's phase-1 annotation set for the final parse. This means returning an empty object from phase-two `getAnnotations()` clears any annotations the same context contributed during phase 1. Single-pass contexts keep their phase-1 snapshot.

This ensures that:

- Single-pass contexts (like environment variables) are available immediately
- Two-pass contexts (like config files) can extract information from the first parse pass without being misclassified when phase 1 already returns non-empty annotations

During phase 1, parsers whose values are not yet resolved (e.g., deferred interactive prompts) use the `ValueParser.placeholder` property to produce a type-appropriate stand-in value. Because the placeholder is a valid inhabitant of the result type, `map()` transforms run normally on it and deferred parts are tracked via `deferredKeys` and selectively hidden as `undefined` before phase-two context collection. No sentinel symbols or runtime checks are needed.

### Help, version, and completion remain available

The `runWith()` family keeps help, version, and completion available without requiring valid configuration files or contexts, but it checks the user parser first. These features are treated as runner-level meta requests only when the parser leaves the token sequence unconsumed:

- `--help` displays help even if later parse phases would fail
- `--version` shows version information without running phase 2
- Completion scripts still skip phase-two context refinement

If the parser accepts the same tokens as ordinary data, such as a positional `help` value or an option value `--help`, the parse result wins and normal context collection continues. Genuine meta requests still stop after phase 1, so users can access documentation and basic information without needing a successful second parse pass.

```ts
// Help works even if config file is missing or invalid
const result = await runWith(parser, "myapp", [configContext], {
  args: ["--help"],
  help: { option: true, onShow: () => process.exit(0) },
});
// → Shows help immediately without errors
```

### Sync and async variants

Three function variants are available:

`runWith()` : Always returns a Promise. Handles both sync and async contexts.

`runWithSync()` : Returns the result directly. All contexts must be synchronous.

`runWithAsync()` : Same as `runWith()`. Explicit async variant for clarity.

```ts
import { runWith, runWithSync, runWithAsync } from "@optique/core/facade";

// Async (recommended for most cases)
const result1 = await runWith(parser, "myapp", contexts, options);

// Sync (only for sync contexts and parsers)
const result2 = runWithSync(parser, "myapp", syncContexts, options);

// Explicit async
const result3 = await runWithAsync(parser, "myapp", contexts, options);
```

## Building custom source contexts

### Creating a simple environment context

A reusable environment context can be created with a factory function that accepts a prefix. This pattern allows different applications to use their own environment variable naming conventions:

```ts
import type { Annotations, SourceContext, SourceContextRequest } from "@optique/core/context";

const envKey = Symbol.for("@myapp/env");

interface EnvData {
  readonly HOST?: string;
  readonly PORT?: string;
  readonly DEBUG?: string;
}

export function createEnvContext(prefix: string = ""): SourceContext {
  return {
    id: envKey,
    phase: "single-pass",
    getAnnotations(): Annotations {
      const data: EnvData = {
        HOST: process.env[`${prefix}HOST`],
        PORT: process.env[`${prefix}PORT`],
        DEBUG: process.env[`${prefix}DEBUG`],
      };
      return { [envKey]: data };
    },
  };
}

// Usage
const envContext = createEnvContext("MYAPP_");
```

When called with `"MYAPP_"`, the context reads `MYAPP_HOST`, `MYAPP_PORT`, and `MYAPP_DEBUG` from the environment. This is a single-pass context since it doesn't need any parsed values.

### Creating a config file context

A config file context is two-pass because it needs to know the file path from parsed arguments. The `getAnnotations()` method receives the parsed result and uses it to load the configuration:

```ts
import type { Annotations, SourceContext, SourceContextRequest } from "@optique/core/context";
import { readFile } from "node:fs/promises";

const configKey = Symbol.for("@myapp/config");

interface ConfigData {
  readonly host?: string;
  readonly port?: number;
  readonly debug?: boolean;
}

export function createConfigContext(): SourceContext {
  return {
    id: configKey,
    phase: "two-pass",
    async getAnnotations(request?: SourceContextRequest): Promise<Annotations> {
      if (request == null || request.phase === "phase1") return {};

      const parsed = request.parsed as { config?: string } | undefined;
      if (!parsed?.config) return {}; // No config file specified

      try {
        const content = await readFile(parsed.config, "utf8");
        const data: ConfigData = JSON.parse(content);
        return { [configKey]: data };
      } catch {
        return {}; // Config file not found or invalid
      }
    },
  };
}

// Usage
const configContext = createConfigContext();
```

Note the defensive checks: when `request.phase` is `"phase1"`, return empty. When the user didn't specify `--config`, return empty. When the file can't be read or parsed, return empty. This ensures the context never throws and gracefully degrades when config isn't available.

### Creating a type-safe config context

The example above hardcodes how to extract the config path from parsed results (`result.config`). This couples the context to a specific parser structure. For a more reusable approach, use `ParserValuePlaceholder` to declare that the caller must provide a `getConfigPath` function:

```ts
import type {
  Annotations,
  ParserValuePlaceholder,
  SourceContext,
  SourceContextRequest,
} from "@optique/core/context";
import { readFile } from "node:fs/promises";

const configKey = Symbol.for("@myapp/config");

interface ConfigData {
  readonly host?: string;
  readonly port?: number;
  readonly debug?: boolean;
}

// Declare required options using ParserValuePlaceholder
interface ConfigContextOptions {
  getConfigPath: (parsed: ParserValuePlaceholder) => string | undefined;
}

// The context type includes required options
type ConfigContext = SourceContext<ConfigContextOptions>;

export function createConfigContext(): ConfigContext {
  return {
    id: configKey,
    phase: "two-pass",
    async getAnnotations(
      request?: SourceContextRequest,
      options?: ConfigContextOptions,
    ): Promise<Annotations> {
      if (request == null || request.phase === "phase1") return {};

      const parsed = request.parsed as ParserValuePlaceholder | undefined;

      // Use the injected getConfigPath function
      const configPath = parsed == null ? undefined : options?.getConfigPath(parsed);
      if (!configPath) return {};

      try {
        const content = await readFile(configPath, "utf8");
        const data: ConfigData = JSON.parse(content);
        return { [configKey]: data };
      } catch {
        return {};
      }
    },
  };
}
```

Now when using `runWith()`, TypeScript _requires_ `contextOptions` with `getConfigPath` and infers the correct type for the `parsed` parameter:

```ts
import { runWith } from "@optique/core/facade";
import { object } from "@optique/core/constructs";
import { option, argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { optional } from "@optique/core/modifiers";

const parser = object({
  config: optional(option("--config", string())),
  host: option("--host", string()),
  input: argument(string()),
});

const configContext = createConfigContext();

// TypeScript requires contextOptions with getConfigPath
const result = await runWith(parser, "myapp", [configContext], {
  args: process.argv.slice(2),
  contextOptions: {
    getConfigPath: (parsed) => parsed.config, // parsed is typed!
  },
});
```

If you omit `contextOptions`, TypeScript reports an error. The `parsed` parameter is automatically typed as `{ config?: string; host: string; input: string }`, providing full type safety and autocompletion.

This pattern is used by _@optique/config_ to provide type-safe config file integration. See the config file integration guide for a complete implementation.

### Best practices for custom contexts

- _Use unique symbols_: Always use `Symbol.for()` with a namespaced string matching your package name
- _Declare `phase` explicitly_: Set `phase: "single-pass"` or `phase: "two-pass"` on every context. This makes refinement intent explicit and prevents the runner from guessing based on the shape of the phase-1 annotations
- _Handle missing data gracefully_: Return empty objects instead of throwing errors
- _Keep contexts focused_: Each context should handle one data source
- _Document the annotation key_: Make it clear what data your context provides

## Limitations and considerations

### Low-level API only

Annotations are only available in low-level parsing functions:

- ✅ Available: `parse()`, `parseSync()`, `parseAsync()`
- ✅ Available via contexts: `runWith()`, `runWithSync()`, `runWithAsync()`
- ❌ Not directly available: `runParser()`, `run()` from _@optique/run_

This is intentional. Annotations are a low-level primitive for building advanced parsers. For high-level usage, use the SourceContext system with `runWith()`.

### State immutability

Annotations are injected into the initial state and should be treated as read-only. Do not modify annotation data during parsing:

```ts
// Good: read-only access
const annotations = getAnnotations(state);
const value = annotations?.[myKey];

// Bad: modifying annotations (undefined behavior)
const annotations = getAnnotations(state);
if (annotations) {
  annotations[myKey] = newValue; // Don't do this
}
```

### Performance considerations

Annotation injection creates a shallow copy of the initial state. This has minimal performance impact, but be aware that it happens on every call to `parse()`, `suggest()`, or `getDocPage()` when annotations are provided.

For `runWith()` with two-pass contexts, two parse passes are performed. This is necessary for the two-phase approach but doubles the parsing overhead. For performance-critical applications:

- Use only single-pass contexts when possible (single pass)
- Cache parsed results rather than re-parsing multiple times
- Consider using `runWithSync()` for sync-only contexts to avoid Promise overhead

## Source-only documentation

_This feature is available since Optique 1.4.0._

A parser without a CLI surface can return `sourceOnly: true` from `getDocFragments()`. This explicitly allows `bindEnv()` to add independent environment documentation. `fail()` and `constant()` already declare it. Empty `fragments` or `usage` arrays do not imply this permission, since a hidden CLI parser may also return empty arrays.

```ts
import type { DocFragments } from "@optique/core/doc";

const docs: DocFragments = {
  fragments: [],
  sourceOnly: true,
};
```

A transparent wrapper should return or spread the whole child result, keeping `sourceOnly` and `environmentBindings`. When combining children, concatenate their environment records in the same scope and order as their CLI fragments. Set `sourceOnly` only when at least one child is represented and every represented child explicitly sets it. A hidden parent must drop the records and the capability; otherwise an outer binding could expose hidden documentation.

Built-in alternative and command parsers collect only the branches their CLI documentation already represents. `conditional()` documents all configured branches. Custom combinators that rebuild `DocFragments` must forward these optional fields deliberately; Optique does not recover discarded metadata.

`DocPage.environmentBindings` contains cloned, visible records, without the producer-only `sourceOnly` flag. Renderers can pass the page to `deriveEnvironmentSection()` to combine these records with `DocEntry.envVars`.

# Testing

Use _@optique/testing_ to check parsed values, help and error output, command handler dispatch, or a CLI running as a child process. Choose the entry point that exercises the behavior your test needs:

```ts
import {} from /* ... */ "@optique/testing/parser";
import {} from /* ... */ "@optique/testing/run";
import {} from /* ... */ "@optique/testing/discover";
import {} from /* ... */ "@optique/testing/cli";
```

## Execution boundaries

Each layer runs strictly more of the application than the one above it:

| Layer                       | Runs                                                                     | Does not run                                    |
| --------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------- |
| _@optique/testing/parser_   | The parser, over a complete argument list                                | Help rendering, output, exits, command handlers |
| _@optique/testing/run_      | The above, plus help, version, completion, and parse-error output        | The code that consumes the parsed value         |
| _@optique/testing/discover_ | The above, plus command discovery, lifecycle hooks, and handler dispatch | A separate CLI process                          |
| _@optique/testing/cli_      | The entire process                                                       | —                                               |

The runner and discovery helpers capture help, version, completion, and parse-error output through injected `stdout` and `stderr` callbacks. Direct writes from command handlers, such as `console.log()`, [`print()`](#runners-and-execution), or `process.stdout.write()`, bypass these callbacks and are not captured by `captureProgramRun()`. Use a child-process test to assert on that output.

## Choosing a layer

Prefer the narrowest layer that still exercises what you are asserting about.

`@optique/testing/parser` : Grammar questions. Does this option accept that value, does a bad value produce the error you intended, does `or()` pick the branch you expect? Nothing is rendered and nothing exits, so the assertions are about values and structured errors rather than text.

`@optique/testing/run` : Runner behavior. Does `--help` print the usage you expect, does an unknown option exit with the code you configured, does the parser return the value your application will receive?

`@optique/testing/discover` : Dispatch. Does the right command module get selected, do program hooks run in order, does a failing handler propagate its error?

`@optique/testing/cli` : The application as users experience it. This is also the only layer that sees the working directory, the environment, stdin, and the exit code of a real process, and the only one that needs the entry point to be runnable.

These layers are complements, not alternatives. A parser test that runs in milliseconds is a poor substitute for one end-to-end check that the binary starts at all, and the reverse is equally true.

## Testing a parser

Use `parseArgsSync()` with a synchronous parser, or `parseArgs()` when the parser may be asynchronous. The latter always returns a promise, including when given a synchronous parser.

```ts
import { command, option } from "@optique/core/primitives";
import { parseArgsSync } from "@optique/testing/parser";

const parser = command("serve", option("--watch"));
const result = parseArgsSync(parser, ["serve", "--watch"]);

if (result.success) {
  result.value; // boolean
} else {
  result.error;
  result.remainingArgs;
  result.commandPath;
}
```

A failure reports the argument suffix that remained where parsing stopped. `commandPath` contains the canonical names of commands matched before that point, even when the input used a command alias. Completion-time failures have an empty `remainingArgs` array because the complete argument list was already consumed.

Both helpers accept the same `ParseOptions` as the core parsing APIs, including annotations. They return parser failures as values, but exceptions thrown by the parser still propagate. `parseArgs()` likewise preserves promise rejections. Neither helper renders help, interprets `--help`/`--version`, writes output, exits, or dispatches a command handler.

## Testing a run

Use `captureRun()` to exercise the same runner behavior as `runAsync()` without writing to process streams or terminating the test process. It accepts either a parser or a `Program` and always returns a promise.

```ts
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { captureRun } from "@optique/testing/run";

const parser = argument(string());
const result = await captureRun(parser, {
  args: ["--help"],
  programName: "greet",
  help: "option",
  colors: false,
  maxWidth: 80,
});

if (result.kind === "returned") {
  result.value; // string
} else {
  result.exitCode; // number
}
```

A normal parse produces a `returned` result with the inferred parser value and an exit code of zero. Help, version, completion, and parse errors produce an `exited` result with the requested exit code. Both variants include separate `stdout` and `stderr` strings with the same trailing newlines as the default runner writers.

The `colors` and `maxWidth` options keep `runAsync()`'s defaults, which depend on the test process's terminal and environment variables. Set both explicitly when asserting rendered text so the result is stable between local terminals and CI.

### Capturing command-scoped usage

_This option is available since Optique 1.4.0._

Pass [`errorUsage: "command"`](#command-scoped-error-usage) to `captureRun()` to test the usage shown above a parse error. The synopsis and error message are both in the exited result's `stderr`. If the runner cannot identify a visible command, it still shows root usage.

### Output boundaries

The capture helper supplies `stdout`, `stderr`, and `onExit`, so callers cannot override them. Exceptions from parsers, contexts, option callbacks, or resource disposal still reject the returned promise. Output written directly through `console.log()`, `print()`, or a process stream bypasses these callbacks and is not captured. Use the child-process layer when a test needs to observe that output or run the application code that consumes the parsed value.

## Testing command discovery and dispatch

Use `captureProgramRun()` to exercise `runProgram()`, including command loading, lifecycle hooks, and handler dispatch. Pass either a `dir` to discover command modules or `commands` for a static registry, including entries returned by `commandsFromModules()`.

This test checks both help and a parse error without running the handler:

```ts
import assert from "node:assert/strict";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand } from "@optique/discover/command";
import { captureProgramRun } from "@optique/testing/discover";

let calls = 0;
const greet = defineCommand({
  path: ["greet"],
  parser: argument(string()),
  handler() {
    calls++;
  },
});

const options = {
  commands: [greet],
  metadata: { name: "example" },
  colors: false,
  maxWidth: 80,
};

const help = await captureProgramRun({
  ...options,
  args: ["greet", "--help"],
});
assert.equal(help.exitCode, 0);
assert.match(help.stdout, /Usage:/);
assert.equal(help.stderr, "");

const failure = await captureProgramRun({ ...options, args: ["greet"] });
assert.equal(failure.exitCode, 1);
assert.notEqual(failure.stderr, "");
assert.equal(calls, 0);
```

For dispatch, assert on an observable handler effect. The helper waits for asynchronous handlers and lifecycle cleanup before resolving:

```ts
import assert from "node:assert/strict";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand } from "@optique/discover/command";
import { captureProgramRun } from "@optique/testing/discover";

const greeted: string[] = [];
const greet = defineCommand({
  path: ["greet"],
  parser: argument(string()),
  async handler(name) {
    await Promise.resolve();
    greeted.push(name);
  },
});

const result = await captureProgramRun({
  commands: [greet],
  metadata: { name: "example" },
  args: ["greet", "Ada"],
  colors: false,
  maxWidth: 80,
});
assert.equal(result.exitCode, 0);
assert.deepEqual(greeted, ["Ada"]);
```

`ProgramRunResult` contains `exitCode`, `stdout`, and `stderr`. A normal completion has exit code zero; help, version, completion, and parse errors report the requested exit code. It has no parsed value or `kind` field because `runProgram()` dispatches the value to the selected handler.

`CaptureProgramRunOptions<R>` preserves `RunProgramOptions<R>`, including hook resource types, but reserves `stdout`, `stderr`, and `onExit` for capture. Each output callback appends its string followed by one newline, matching the default writers, even when the string is empty or already ends in a newline. The helper inherits argument, color, and width defaults from `runProgram()`; set `args`, `colors`, and `maxWidth` explicitly for repeatable tests.

Errors from discovery, imports, handlers, hooks, and resource disposal reject the promise according to `runProgram()`'s error handling, including its `onError` rules. They are not converted into exit results. Commands and hooks run in the test process, so their side effects are real. Direct writes through `console.log()`, `print()`, or process streams bypass capture; use a child process to assert on those writes.

## Testing a real CLI

Use `createCliRunner()` when the test needs to observe the complete application, including direct console output, stdin, and process exit status:

```ts
import assert from "node:assert/strict";
import { createCliRunner } from "@optique/testing/cli";

const cli = createCliRunner({
  entrypoint: new URL("./cli.mjs", import.meta.url),
});
const help = await cli.invoke("--help");
assert.equal(help.exitCode, 0);
assert.match(help.stdout, /Usage:/);

const result = await cli.invoke({
  args: ["greet"],
  stdin: "Ada\n",
  env: { GREETING: "Hello", DEBUG: undefined },
  timeout: 10_000,
});
assert.equal(result.stdout, "Hello, Ada!\n");
```

`CliResult` contains separate UTF-8 `stdout` and `stderr` strings, `exitCode: number | null`, and `signal: string | null`. A nonzero exit code is a result, including a CLI's parse error or uncaught handler exception. A signal termination reports its signal instead of an exit code. Output is preserved without trimming, including CRLF, ANSI escapes, and trailing newlines. The runner does not force color or terminal width settings; configure these in your CLI or environment when asserting rendered text.

### Selecting a runtime

With `entrypoint`, the child uses the current runtime's executable. Deno receives `run` before the entry point; Node.js and Bun receive the entry point directly. `runtimeArgs` goes before the entry point. Parent runtime flags are not inherited, and the helper does not install dependencies, build TypeScript, or infer a loader. Use runnable JavaScript on Node.js versions that cannot execute your TypeScript source directly, or supply an explicit loader.

Deno permissions must be explicit:

```ts
import { createCliRunner } from "@optique/testing/cli";

const cli = createCliRunner({
  entrypoint: new URL("./cli.ts", import.meta.url),
  runtimeArgs: ["--allow-read", "--allow-env"],
});
```

To select a different executable, supply a nonempty `command` array instead of `entrypoint` and `runtimeArgs`:

```ts
import { createCliRunner } from "@optique/testing/cli";

const cli = createCliRunner({ command: ["node", "./dist/cli.js"] });
await cli.invoke("--version");
```

Commands and arguments are passed without a shell. Spaces and shell metacharacters remain literal; no quoting, splitting, or expansion is applied.

### Invocation settings

`invoke(...args)` accepts individual string arguments. `invoke({ args, ... })` adds per-call options; `args` defaults to an empty array. `stdin` is a UTF-8 string and the input pipe always receives EOF, even when stdin is omitted. The runner reads stdout and stderr concurrently while writing input.

`cwd`, `env`, `timeout`, `signal`, and `cleanup` can be set on the factory and overridden on each invocation. The factory fixes its working directory and entry point to absolute paths when created. A relative invocation `cwd` is resolved against that factory directory and does not relocate the entry point. Factory arrays, environment settings, and URL paths are copied, so later edits to them do not change the runner.

The child inherits the parent's environment at invocation time, then applies factory and per-call overrides in that order. An `undefined` value removes a variable from the supplied environment, although the runtime or operating system may restore system variables such as `PATH`. Environment names are case-insensitive on Windows. Invocations do not change the parent process's environment or working directory and can run concurrently.

The default `timeout` is 5,000 milliseconds; `0` disables it. Values must be integers between `0` and `2147483647`. The limit includes output collection, so an exited CLI whose descendants keep its pipes open can still time out. An invocation `signal` replaces the factory signal. An already-aborted signal prevents the child from starting.

### Failures and cleanup

Execution failures, timeouts, cancellation, input/output failures, and cleanup failures reject with `CliInvocationError`. Its `reason` is `"spawn"`, `"timeout"`, `"aborted"`, `"io"`, or `"cleanup"`, respectively. The error contains partial `stdout` and `stderr`, observed `exitCode` and `signal`, and an underlying `cause` when available:

```ts
import { CliInvocationError, createCliRunner } from "@optique/testing/cli";

const cli = createCliRunner({ entrypoint: "./cli.mjs", timeout: 1_000 });
try {
  await cli.invoke("serve");
} catch (error) {
  if (!(error instanceof CliInvocationError)) throw error;
  console.error(error.reason, error.stdout, error.stderr);
}
```

Invalid factory options throw `TypeError` or `RangeError`; invalid invocation options reject the promise. If cleanup also fails, `reason` becomes `"cleanup"` and an `AggregateError` cause preserves the original failure and cleanup errors, in that order. Cleanup errors identify the failed stage and preserve underlying process or pipe errors as their own `cause`.

`cleanup: "child"` is the default and terminates only the direct child on failure. Choose `cleanup: "tree"` when the CLI starts other processes that should also be terminated on failure. On POSIX systems this creates a process group, sends `SIGTERM`, waits up to one second, and then sends `SIGKILL` if needed, allowing another second for final cleanup. Windows terminates the child forcibly; tree cleanup uses the system `taskkill.exe /T /F` with a combined two-second bound for the tool and subsequent cleanup. The tool can use the remaining cleanup time without a separate one-second cutoff. Cleanup time is additional to the invocation timeout.

Tree cleanup handles ordinary descendants, not processes that escape their group or become orphaned. On Windows, if the direct child has already exited, the runner does not start a new `taskkill` using its old PID. Normal completion does not trigger a process-tree sweep. This helper is not a process sandbox; fixtures that deliberately detach descendants need their own cleanup.

## Shared contracts

The package root holds only the contracts that mean the same thing at more than one boundary. Today that is `CapturedOutput`, the pair of captured streams:

```ts
import type { CapturedOutput } from "@optique/testing";

function assertQuiet(output: CapturedOutput): void {
  if (output.stderr !== "") throw new Error(output.stderr);
}
```

The two streams stay separate and their text is preserved exactly, including trailing newlines, so a test can assert which stream a message reached.

Results that differ by layer stay with the layer that produces them. A parse failure, an intentional runner exit, and a terminating signal are not the same kind of outcome, and flattening them into one result shape would hide the distinction that made these layers worth separating.

# CLI patterns cookbook

This cookbook provides practical recipes for common command-line interface patterns using Optique. Each pattern demonstrates not just how to implement a specific feature, but the underlying principles that make it work, helping you understand how to adapt these techniques to your own applications.

The examples focus on real-world CLI patterns you'll encounter when building command-line tools: handling mutually exclusive options, implementing dependent flags, parsing key–value pairs, and organizing complex subcommand structures.

## Core patterns

These recipes use only _@optique/core_ and _@optique/run_.

### Subcommands with distinct behaviors

---

Many CLI tools organize functionality into subcommands, where each subcommand has its own set of options and arguments. This pattern is essential for tools that perform multiple related operations, like Git (`git commit`, `git push`) or Docker (`docker run`, `docker build`).

```ts
import { object, or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";
const addCommand = command(
  "add",
  object({
    action: constant("add"),
    key: argument(string({ metavar: "KEY" })),
    value: argument(string({ metavar: "VALUE" })),
  }),
);

const removeCommand = command(
  "remove",
  object({
    action: constant("remove"),
    key: argument(string({ metavar: "KEY" })),
  }),
);

const editCommand = command(
  "edit",
  object({
    action: constant("edit"),
    key: argument(string({ metavar: "KEY" })),
    value: argument(string({ metavar: "VALUE" })),
  }),
);

const listCommand = command(
  "list",
  object({
    action: constant("list"),
    pattern: optional(option("-p", "--pattern", string({ metavar: "PATTERN" }))),
  }),
);

const parser = or(addCommand, removeCommand, editCommand, listCommand);

const result = run(parser);

// The result type consists of a discriminated union of all commands.
```

The key insight here is using [`or()`](#or-parser) to create a discriminated union of different command parsers. Each [`command()`](#command-parser) parser:

1.  _Matches a specific keyword_ (`"add"`, `"remove"`, etc.) as the first argument
2.  _Provides a unique type tag_ using [`constant()`](#constant-parser) to distinguish commands in the result type
3.  _Defines command-specific arguments_ that only apply to that particular command

The `constant("add")` pattern is crucial because it creates a literal type that TypeScript can use for exhaustive checking. When you handle the result, TypeScript knows exactly which fields are available based on the `action` value:

```ts
const result = 0 as unknown as
  | {
      readonly action: "add";
      readonly key: string;
      readonly value: string;
    }
  | {
      readonly action: "remove";
      readonly key: string;
    }
  | {
      readonly action: "edit";
      readonly key: string;
      readonly value: string;
    }
  | {
      readonly action: "list";
      readonly pattern: string | undefined;
    };
if (result.action === "add") {
  // TypeScript knows: result.key and result.value are available
  console.log(`Adding ${result.key}=${result.value}`);
} else if (result.action === "remove") {
  // TypeScript knows: only result.key is available
  console.log(`Removing ${result.key}`);
}
```

This pattern scales well because adding new subcommands only requires extending the `or()` combinator with new command parsers.

### Shared options across subcommands

Real-world CLIs almost always have a handful of flags that apply to every subcommand: `--verbose`, `--config`, `--dry-run`, and so on. Duplicating them into each `or()` branch is error-prone and makes the help output harder to maintain. The canonical solution is to lift the shared options into their own `object()` and compose it with the subcommand dispatcher using `merge()`:

```ts
import { merge, object, or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";
const globals = object({
  verbose: option("-v", "--verbose"),
  config: optional(option("-c", "--config", string({ metavar: "FILE" }))),
});

const buildCommand = command(
  "build",
  object({
    action: constant("build"),
    target: argument(string({ metavar: "TARGET" })),
  }),
);

const deployCommand = command(
  "deploy",
  object({
    action: constant("deploy"),
    environment: argument(string({ metavar: "ENV" })),
    force: option("--force"),
  }),
);

const parser = merge(globals, or(buildCommand, deployCommand));

const result = run(parser);

// verbose and config are always present; action, target, environment,
// and force depend on which subcommand was invoked.
```

The result type _flattens_ the shared fields alongside the command-specific ones. `result.verbose` and `result.config` are always present regardless of which subcommand was invoked. Switching on `result.action` narrows the branch-specific fields:

```ts
const result = 0 as unknown as
  | {
      readonly verbose: boolean;
      readonly config: string | undefined;
      readonly action: "build";
      readonly target: string;
    }
  | {
      readonly verbose: boolean;
      readonly config: string | undefined;
      readonly action: "deploy";
      readonly environment: string;
      readonly force: boolean;
    };
if (result.action === "build") {
  // TypeScript knows: result.target is available
  console.log(`Building ${result.target}${result.verbose ? " (verbose)" : ""}.`);
} else {
  // TypeScript knows: result.environment and result.force are available
  console.log(`Deploying to ${result.environment}${result.force ? " (forced)" : ""}.`);
}
```

A few things to note about this pattern:

- _`group()` for help text_: Wrap `globals` with `group("Global options", globals)` to place the shared options under a labeled section in the help output. See the [grouped mutually exclusive options](#grouped-mutually-exclusive-options) recipe for an example of `group()` in action.

- _Config-file defaults_: When `--config` should supply defaults from a file via _@optique/config_, the same `merge(globals, or(...))` shape plugs directly into the `contexts:` option of `runAsync()`. See the [config file integration](#config-file-integration) recipe.

- _When this pattern is not the right fit_: If the shared options need different defaults per command, this idiom does not help. Reach for _@optique/discover_ instead; it lets each command module declare its own defaults while sharing a common entry point.

### Command and option headings in help

Use the runner's `helpSections` setting to separate command lists from options without adding a group wrapper to each command:

```ts
import { merge, object, or } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { optional } from "@optique/core/modifiers";
import { command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const logs = optional(
  option("-L", "--logs", string({ metavar: "DIR" }), {
    description: message`Logs directory`,
  }),
);
const list = command("list", object({ action: constant("list"), logs }), {
  brief: message`List run directories`,
});
const rotate = command("rotate", object({ action: constant("rotate"), logs }), {
  brief: message`Rotate run directories`,
});
const cli = merge(
  object({ verbose: option("-v", "--verbose") }),
  object({ command: or(list, rotate) }),
);

const config = run(cli, {
  programName: "runs",
  help: "option",
  version: "1.0.0",
  helpSections: { commands: "Commands", options: "Options" },
});
```

The sections in `runs --help` look like this:

```text
Commands:
  list                        List run directories
  rotate                      Rotate run directories

Options:
  -v, --verbose
  --help                      Show help information.
  --version                   Show version information.
```

The `runs list --help` page has no command list, so its options have no heading:

```text
  -L, --logs DIR              Logs directory
  -v, --verbose
```

The same rule applies at every level: a nested page with further commands gets headings, while a page without commands does not get automatic headings. Explicitly titled groups keep their titles on either page. Leave the command bodies and global options unlabeled if you want heading-free help on leaf pages.

To label only the command list using existing parser combinators, wrap the dispatcher in [`group("Commands", or(...))`](#grouping-commands). See [automatic help sections](#automatic-help-sections) for partial labels, section merging, and built-in help commands.

### Positional prefixes before subcommands

Some tools accept a small positional prefix before the subcommand itself. For example, a deployment tool might accept an optional profile before commands such as `build` or `deploy`:

```bash
tool build app
tool staging deploy production --force
```

Use [`seq()`](#seq-parser) when the order of parsers is part of the grammar. The optional profile is considered first, then the command parser is considered after it:

```ts
import { object, or, seq } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";
const parser = seq(
  optional(argument(string({ metavar: "PROFILE" }))),
  or(
    command(
      "build",
      object({
        action: constant("build"),
        target: argument(string({ metavar: "TARGET" })),
      }),
    ),
    command(
      "deploy",
      object({
        action: constant("deploy"),
        environment: argument(string({ metavar: "ENV" })),
        force: option("--force"),
      }),
    ),
  ),
);

const [profile, commandResult] = run(parser);

const profileName = profile ?? "default";

if (commandResult.action === "build") {
  console.log(`Building ${commandResult.target} with ${profileName}.`);
} else {
  console.log(`Deploying ${commandResult.environment} with ${profileName}.`);
}
```

The important distinction from [`tuple()`](#tuple-parser) is that `seq()` advances through child parsers in declaration order. A fixed optional positional parser can be skipped when the next token is a later command name, so `tool build app` is parsed as “no profile, then the `build` command.”

`seq()` deliberately avoids backtracking. If you put a variadic positional parser before a command, it may consume too much input before the command has a chance to match. Keep the prefix fixed, or add a clear boundary such as an option, command name, or `--`.

### Mutually exclusive options

Sometimes you need to accept different sets of options that cannot be used together. This pattern is common in tools that can operate in different modes, where each mode requires its own configuration.

```ts
import { object, or } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { argument, constant, option } from "@optique/core/primitives";
import { integer, string, url } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
import { print, run } from "@optique/run";
const parser = or(
  object({
    mode: constant("server"),
    host: withDefault(option("-h", "--host", string({ metavar: "HOST" })), "0.0.0.0"),
    port: option("-p", "--port", integer({ metavar: "PORT", min: 1, max: 0xffff })),
  }),
  object({
    mode: constant("client"),
    url: argument(url()),
  }),
);

const result = run(parser);

// The result type is a discriminated union of server and client modes.
```

This pattern uses [`or()`](#or-parser) at the parser level rather than just for individual flags. Each branch of the `or()` represents a complete, valid configuration:

Server mode : Requires `--port` option and accepts optional `--host`

Client mode : Requires a URL argument

The [`constant()`](#constant-parser) combinator in each branch serves as a discriminator, making it easy to determine which mode was selected and what options are available. The type system prevents you from accidentally accessing client-only fields when in server mode.

The [`withDefault()`](#withdefault-parser) wrapper ensures that optional fields have sensible defaults, but only within their respective modes. The client mode doesn't get a default host because it doesn't use one.

### Mutually exclusive flags

For simpler cases where you need exactly one of several flags, you can use mutually exclusive flags that map to different values.

```ts
import { or } from "@optique/core/constructs";
import { map, withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { message } from "@optique/core/message";
import { run } from "@optique/run";
const modeParser = withDefault(
  or(
    map(option("-a", "--mode-a"), () => "a" as const),
    map(option("-b", "--mode-b"), () => "b" as const),
    map(option("-c", "--mode-c"), () => "c" as const),
  ),
  "default" as const,
);

const result = run(modeParser);

// The result type is a union of "a", "b", "c", or "default".
```

This pattern combines [`or()`](#or-parser) with [`map()`](#map-parser) to transform boolean flag presence into more meaningful values. Each [`option()`](#option-parser) parser only succeeds when its flag is present, and `map()` transforms the boolean result into a string literal.

The [`withDefault()`](#withdefault-parser) wrapper handles the case where no flags are provided, giving you a fallback behavior. This is different from the previous pattern because:

- _Conflict detection_: If multiple flags are provided, the parser rejects them with an error (e.g., `--mode-a` and `--mode-b` cannot be used together)
- _Simpler structure_: Returns a simple string rather than an object
- _Default handling_: Has a meaningful fallback when no options are given

### Optional mutually exclusive flags

Sometimes you want mutually exclusive options where _none_ of them need to be provided. For example, a verbosity setting where you can specify `--verbose` or `--quiet`, but the default behavior applies when neither is given.

The key insight is that [`or()`](#or-parser) requires at least one alternative to match. To make all alternatives optional, wrap the `or()` with [`optional()`](#optional-parser):

```ts
import { object, or } from "@optique/core/constructs";
import { map, optional, withDefault } from "@optique/core/modifiers";
import { flag } from "@optique/core/primitives";
import { run } from "@optique/run";
// Using optional(): returns undefined when no flag is provided
const outputMode = optional(
  or(
    map(flag("--verbose", "-v"), () => "verbose" as const),
    map(flag("--quiet", "-q"), () => "quiet" as const),
  ),
);

// Using withDefault(): returns a default value when no flag is provided
const outputModeWithDefault = withDefault(
  or(
    map(flag("--verbose", "-v"), () => "verbose" as const),
    map(flag("--quiet", "-q"), () => "quiet" as const),
  ),
  "normal" as const,
);

const result1 = run(outputMode);

const result2 = run(outputModeWithDefault);

console.debug(result1, result2);
```

This pattern differs from the basic [mutually exclusive flags](#mutually-exclusive-flags) pattern in an important way:

- _Without wrapper_: `or(A, B)` requires at least one to match—parsing fails if neither is provided
- _With `optional()`_: Returns `undefined` when no alternative matches
- _With `withDefault()`_: Returns a fallback value when no alternative matches

Choose based on your needs:

- Use `optional(or(...))` when the absence of a choice is meaningful (e.g., “use system default”)
- Use `withDefault(or(...), fallback)` when you always want a concrete value

### Dependent options

Some CLI tools have options that only make sense when another option is present. This creates a dependency relationship where certain options are only valid in specific contexts.

```ts
import { merge, object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { flag, option } from "@optique/core/primitives";
import { message } from "@optique/core/message";
import { run } from "@optique/run";
const unionParser = withDefault(
  object({
    flag: flag("-f", "--flag"),
    dependentFlag: option("-d", "--dependent-flag"),
    dependentFlag2: option("-D", "--dependent-flag-2"),
  }),
  { flag: false as const } as const,
);

const parser = merge(
  unionParser,
  object({
    normalFlag: option("-n", "--normal-flag"),
  }),
);

const result = run(parser);

// The result type enforces that dependentFlag and dependentFlag2 are only
// available when flag is true.
```

This pattern uses conditional typing to enforce dependencies at compile time. The [`withDefault()`](#withdefault-parser) combinator creates a union type where:

When `flag: false` : Only the main flag is available

When `flag: true` : Additional dependent options become available

This ensures that TypeScript prevents accessing dependent options unless the main flag is `true`. The [`merge()`](#merge-parser) combinator allows you to combine the conditional parser with other independent options that are always available.

The key insight is that dependent options are often about context: when certain features are enabled, additional configuration becomes relevant.

### Inter-option value dependencies

_This API is available since Optique 0.10.0._

Sometimes one option's _valid values_ depend on another option's value. For example, a `--log-level` option might accept `debug` and `trace` in development mode, but only `warn` and `error` in production. The [`dependency()`](#inter-option-dependencies) system provides type-safe support for these relationships.

```ts
import { dependency } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

// Create a dependency source from the mode option
const modeParser = dependency(choice(["dev", "prod"] as const));

// Create a derived parser whose valid values depend on mode
const logLevelParser = modeParser.derive({
  metavar: "LEVEL",
  mode: "sync",
  factory: (mode) =>
    choice(mode === "dev" ? ["debug", "info", "warn", "error"] : ["warn", "error"]),
  defaultValue: () => "dev" as const,
});

const parser = object({
  mode: option("--mode", modeParser),
  logLevel: option("--log-level", logLevelParser),
});

const config = run(parser);

// In dev mode: --log-level debug ✓
// In prod mode: --log-level debug ✗ (invalid)
```

This pattern differs from the [dependent options](#dependent-options) pattern above in an important way:

- _Dependent options_: Controls whether options are _available_ based on a flag's presence
- _Value dependencies_: Controls which _values are valid_ based on another option's value

### Multiple dependencies

When an option depends on multiple other options, use `deriveFrom()`:

```ts
import { dependency, deriveFrom } from "@optique/core/dependency";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const envParser = dependency(choice(["local", "staging", "prod"] as const));
const regionParser = dependency(choice(["us", "eu", "asia"] as const));

// Server names depend on both environment and region
const serverParser = deriveFrom({
  metavar: "SERVER",
  mode: "sync",
  dependencies: [envParser, regionParser] as const,
  factory: (env, region) =>
    choice(env === "local" ? ["localhost"] : [`${env}-${region}-1`, `${env}-${region}-2`]),
  defaultValues: () => ["local", "us"] as const,
});

const parser = object({
  env: option("--env", envParser),
  region: option("--region", regionParser),
  server: option("--server", serverParser),
});

const config = run(parser);
// --env prod --region eu --server prod-eu-1 ✓
// --env local --server localhost ✓
// --env local --server prod-us-1 ✗ (invalid for local)
```

The dependency system also integrates with shell completion—when users request completions for `--server`, they see suggestions appropriate for the current `--env` and `--region` values.

For more details, see the [_Inter-option dependencies_](#inter-option-dependencies) concept guide.

### Conditional options based on discriminator

_This API is available since Optique 0.8.0._

When you have options that depend on a specific discriminator value (like a `--reporter` option determining which additional options are valid), the [`conditional()`](#conditional-parser) combinator provides a clean solution.

```ts
import { conditional, object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { choice, integer, string } from "@optique/core/valueparser";
import { run } from "@optique/run";
const reporterParser = conditional(
  option("--reporter", choice(["console", "junit", "html", "json"])),
  {
    console: object({
      colors: optional(option("--colors")),
    }),
    junit: object({
      outputFile: option("--output-file", string({ metavar: "FILE" })),
    }),
    html: object({
      outputDir: option("--output-dir", string({ metavar: "DIR" })),
      title: optional(option("--title", string())),
    }),
    json: object({
      pretty: optional(option("--pretty")),
      indent: optional(option("--indent", integer({ min: 0, max: 8 }))),
    }),
  },
);

const result = run(reporterParser);
// The result type is a tuple union based on the discriminator value.
```

This pattern is different from using [`or()`](#or-parser) with [`constant()`](#constant-parser) because:

- _Explicit discriminator_: The user provides `--reporter junit` rather than inferring mode from which options are present
- _Clear error messages_: If `--reporter junit` is provided but `--output-file` is missing, the error clearly states that `--output-file` is required when using the junit reporter
- _Tuple result_: The result is `["junit", { outputFile: "..." }]` rather than a merged object, making the discriminator value easily accessible

### With default branch

For CLIs where the discriminator is optional, provide a default branch:

```ts
import { conditional, object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { choice, string } from "@optique/core/valueparser";
import { run } from "@optique/run";
const outputParser = conditional(
  option("--format", choice(["json", "xml", "csv"])),
  {
    json: object({ pretty: optional(option("--pretty")) }),
    xml: object({ indent: optional(option("--indent", string())) }),
    csv: object({ delimiter: optional(option("--delimiter", string())) }),
  },
  // Default: text output with optional color
  object({ color: optional(option("--color")) }),
);

const [format, options] = run(outputParser);

if (format === undefined) {
  // Default branch: text output
  console.log(`Text output, color: ${options.color ?? false}`);
} else if (format === "json") {
  // JSON format with pretty option
  console.log(`JSON output, pretty: ${options.pretty ?? false}`);
}
```

When no `--format` option is provided, the default branch is used and the format is `undefined`.

### Type-safe pattern matching

The tuple result enables concise pattern matching:

```ts
import { conditional, object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { choice, string, integer } from "@optique/core/valueparser";
import { run } from "@optique/run";

const reporterParser = conditional(
  option("--reporter", choice(["console", "junit", "html", "json"])),
  {
    console: object({
      colors: optional(option("--colors")),
    }),
    junit: object({
      outputFile: option("--output-file", string({ metavar: "FILE" })),
    }),
    html: object({
      outputDir: option("--output-dir", string({ metavar: "DIR" })),
      title: optional(option("--title", string())),
    }),
    json: object({
      pretty: optional(option("--pretty")),
      indent: optional(option("--indent", integer({ min: 0, max: 8 }))),
    }),
  },
);
const [reporter, config] = run(reporterParser);

switch (reporter) {
  case "console":
    // TypeScript knows: config is { colors: boolean | undefined }
    console.log(`Console output with colors: ${config.colors ?? true}`);
    break;
  case "junit":
    // TypeScript knows: config is { outputFile: string }
    console.log(`Writing JUnit report to ${config.outputFile}`);
    break;
  case "html":
    // TypeScript knows: config is { outputDir: string, title: string | undefined }
    console.log(`Writing HTML report to ${config.outputDir}`);
    break;
  case "json":
    // TypeScript knows: config is { pretty: boolean | undefined, indent: number | undefined }
    console.log(`JSON output, pretty: ${config.pretty ?? false}`);
    break;
}
```

The [`conditional()`](#conditional-parser) combinator is ideal when your CLI has a discriminator option that determines which set of additional options becomes valid. It provides better type inference and clearer error messages than manually building discriminated unions with `or()`.

### Key–value pair options

Many CLI tools accept configuration as key–value pairs, similar to environment variables or configuration files. This pattern is common in containerization tools and configuration management systems.

```ts
import { object, or } from "@optique/core/constructs";
import { map, multiple } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { message } from "@optique/core/message";
import { keyValue } from "@optique/core/valueparser";
import { print, run } from "@optique/run";
// Docker-style environment variables
const dockerParser = object({
  env: map(multiple(option("-e", "--env", keyValue())), (pairs) => Object.fromEntries(pairs)),
  labels: map(multiple(option("-l", "--label", keyValue({ separator: ":" }))), (pairs) =>
    Object.fromEntries(pairs),
  ),
});

// Kubernetes-style configuration
const k8sParser = object({
  set: map(multiple(option("--set", keyValue())), (pairs) => Object.fromEntries(pairs)),
  values: map(multiple(option("--values", keyValue({ separator: ":" }))), (pairs) =>
    Object.fromEntries(pairs),
  ),
});

const parser = or(dockerParser, k8sParser);

const config = run(parser);

if ("env" in config) {
  // config.env and config.labels are now Record<string, string>
  print(message`Environment: ${JSON.stringify(config.env, null, 2)}`);
  print(message`Labels: ${JSON.stringify(config.labels, null, 2)}`);
} else {
  // config.set and config.values are now Record<string, string>
  print(message`Set: ${JSON.stringify(config.set, null, 2)}`);
  print(message`Values: ${JSON.stringify(config.values, null, 2)}`);
}
```

This pattern demonstrates several advanced techniques:

### Built-in key–value parser

The built-in `keyValue()` parser:

- _Validates format_: Ensures the input contains the separator
- _Splits correctly_: Handles the separator appearing in values
- _Allows empty values_: Accepts values such as `KEY=` by default, which is useful for environment variables and build defines
- _Supports different separators_: Configurable for different use cases
- _Narrows either side_: Accepts child `key` and `value` parsers for stricter validation and type inference

### Multiple collection

Using [`multiple()`](#multiple-parser) allows collecting many key–value pairs:

```bash
myapp -e DATABASE_URL=postgres://... -e DEBUG=true -l app:web -l version:1.0
```

### Type transformation with `map()`

The example uses [`map()`](#map-parser) to transform the parsed `readonly [string, string][]` array directly into a `Record<string, string>`.

This transformation happens at parse time, so your application receives structured objects rather than arrays of tuples. The type system correctly infers `Record<string, string>` for each field, providing better IDE support and type safety.

This pattern is powerful because it bridges the gap between command-line interfaces and structured configuration data.

For stricter domains, pass child value parsers to `keyValue()`:

```ts
import { choice, integer, keyValue } from "@optique/core/valueparser";

const portSetting = keyValue({
  key: choice(["port"] as const),
  value: integer({ min: 1, max: 65535 }),
});

const result = portSetting.parse("port=5432");
```

Shell escaping and quotes are handled before Optique receives an argv token. For example, `--set name="hello world"` normally arrives as the single value `name=hello world`, and `keyValue()` splits only that final token.

### Verbosity levels

Command-line tools often need different levels of output detail. The traditional Unix approach uses repeated flags: `-v` for verbose, `-vv` for very verbose, and so on.

```ts
import { object } from "@optique/core/constructs";
import { map, multiple } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { message } from "@optique/core/message";
import { print, run } from "@optique/run";
const VERBOSITY_LEVELS = ["debug", "info", "warning", "error"] as const;

const verbosityParser = object({
  verbosity: map(
    multiple(option("-v", "--verbose")),
    (v) => VERBOSITY_LEVELS.at(-Math.min(v.length, VERBOSITY_LEVELS.length - 1) - 1)!,
  ),
});

const result = run(verbosityParser);

print(message`Verbosity level: ${result.verbosity}.`);
```

This pattern combines several concepts:

### Repeated flag collection

`multiple(option("-v", "--verbose"))` collects all instances of the flag, creating an array of boolean values. Each occurrence adds another `true` to the array.

### Length-based mapping

The [`map()`](#map-parser) transformation converts array length into verbosity levels:

- `-v` → `["debug", "info", "warning", "error"].at(-1-1)` → `"error"`
- `-vv` → `["debug", "info", "warning", "error"].at(-2-1)` → `"warning"`
- `-vvv` → `["debug", "info", "warning", "error"].at(-3-1)` → `"info"`
- `-vvvv` → `["debug", "info", "warning", "error"].at(-4-1)` → `"debug"`

The negative indexing with [`Array.at()`] creates an inverse relationship: more flags mean more verbose output (lower threshold). The [`Math.min()`] prevents going beyond the available levels.

This pattern is elegant because it:

- _Matches user expectations_: More `-v` flags = more output
- _Has natural limits_: Caps at maximum verbosity level
- _Fails gracefully_: Extra flags don't cause errors

[`Array.at()`]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/at
[`Math.min()`]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/min

### Grouped mutually exclusive options

When you have many mutually exclusive options, grouping them in help output improves usability while maintaining the same parsing logic.

```ts
import { group, or } from "@optique/core/constructs";
import { map, withDefault } from "@optique/core/modifiers";
import { flag } from "@optique/core/primitives";
import { message } from "@optique/core/message";
import { print, run } from "@optique/run";
const formatParser = withDefault(
  group(
    "Formatting options",
    or(
      map(flag("--json", { description: message`Use JSON format.` }), () => "json" as const),
      map(flag("--yaml", { description: message`Use YAML format.` }), () => "yaml" as const),
      map(flag("--toml", { description: message`Use TOML format.` }), () => "toml" as const),
      map(flag("--xml", { description: message`Use XML format.` }), () => "xml" as const),
    ),
  ),
  "json" as const,
);

const result = run(formatParser, { help: "option" });

print(message`Output format: ${result}.`);
```

This pattern introduces the `group()` combinator to organize related options in help output. The parsing logic is identical to the basic mutually exclusive flags pattern, but the help text is better organized:

```text
Formatting options:
  --json                      Use JSON format.
  --yaml                      Use YAML format.
  --toml                      Use TOML format.
  --xml                       Use XML format.
```

The `group()` combinator is purely cosmetic for help generation—it doesn't change parsing behavior. This separation of concerns allows you to optimize for both code clarity and user experience independently.

### Negatable Boolean options

Linux CLI tools commonly support positive and negative option pairs such as `--color` and `--no-color`. Use [`negatableFlag()`](#negatableflag-parser) when users should be able to override a Boolean setting in either direction.

```ts
import { object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { negatableFlag, option } from "@optique/core/primitives";
import { message } from "@optique/core/message";
import { print, run } from "@optique/run";
declare function detectColorSupport(): boolean;
const configParser = object({
  codeFence: withDefault(
    negatableFlag(
      {
        positive: "--code-fence",
        negative: "--no-code-fence",
      },
      {
        description: message`Enable or disable Markdown code fences.`,
      },
    ),
    true,
  ),

  lineNumbers: option("--line-numbers"),

  colors: withDefault(
    negatableFlag(
      {
        positive: "--colors",
        negative: "--no-colors",
      },
      {
        description: message`Enable or disable colored output.`,
      },
    ),
    () => detectColorSupport(),
    { message: message`auto` },
  ),

  syntax: withDefault(
    negatableFlag(
      {
        positive: "--syntax",
        negative: "--no-syntax",
      },
      {
        description: message`Enable or disable syntax highlighting.`,
      },
    ),
    true,
  ),
});

const result = run(configParser);

console.debug(result);
```

`negatableFlag()` returns `true` for the positive flag and `false` for the negative flag. By itself it requires one of the two flags, so the example wraps each parser with [`withDefault()`](#withdefault-parser) to keep the defaults explicit.

The `message` option on `withDefault()` only changes the displayed default label; `detectColorSupport()` still returns the Boolean fallback value.

When `--code-fence` is provided : `negatableFlag()` produces `true`

When neither flag is provided : `withDefault()` uses the default value `true`

When `--no-code-fence` is provided : `negatableFlag()` produces `false`

If a CLI only supports a negative form, keep the simpler `option()` and `map()` pattern:

```ts
import { map } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";

const codeFence = map(option("--no-code-fence"), (provided) => !provided);
```

### Usage examples

```bash
# All defaults: codeFence=true, lineNumbers=false,
# colors follow auto-detection, syntax=true
myapp

# Disable colors and syntax, enable line numbers explicitly
myapp --no-colors --no-syntax --line-numbers

# Enable colors explicitly when auto-detection would disable them
myapp --colors
```

This pattern is particularly useful for configuration-heavy tools where users need fine-grained control over defaults that may come from configuration files, environment variables, or runtime detection.

### Conditional defaults based on input consumption

_This API is available since Optique 0.10.0._

Sometimes you need different behavior based on whether the user provided any options at all. For example, a CLI tool might show help when invoked with no arguments, but apply default values when at least one option is provided.

The [`nonEmpty()`](#nonempty-parser) modifier combined with [`longestMatch()`](#longestmatch-parser) enables this pattern:

```ts
import { longestMatch, object } from "@optique/core/constructs";
import { nonEmpty, optional, withDefault } from "@optique/core/modifiers";
import { constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

// Active mode: requires at least one option to be provided
const activeParser = nonEmpty(
  object({
    mode: constant("active" as const),
    cwd: withDefault(option("--cwd", string()), "./"),
    key: optional(option("--key", string())),
  }),
);

// Help mode: fallback when no options are given
const helpParser = object({
  mode: constant("help" as const),
});

const parser = longestMatch(activeParser, helpParser);

const result = run(parser);

if (result.mode === "help") {
  console.log("No options provided. Showing help.");
} else {
  console.log(`Running with cwd=${result.cwd}, key=${result.key ?? "none"}`);
}
```

### How it works

Without `nonEmpty()`, the `activeParser` would always succeed even with no input, because all its options have defaults or are optional. This means it would consume 0 tokens and still produce a valid result, preventing the `helpParser` from ever being selected.

The `nonEmpty()` modifier changes this behavior:

1.  When no options are provided, `activeParser` succeeds but consumes 0 tokens
2.  `nonEmpty()` detects this and converts the success into a failure
3.  `longestMatch()` then falls back to `helpParser`, which also consumes 0 tokens but succeeds
4.  The result is the help mode

When at least one option is provided:

1.  `activeParser` succeeds and consumes at least one token
2.  `nonEmpty()` allows this success to pass through
3.  `longestMatch()` selects `activeParser` because it consumed more tokens
4.  Default values are applied to unprovided options

### Usage examples

```bash
# No options: help mode
myapp
# → "No options provided. Showing help."

# With --key: active mode with defaults
myapp --key mykey
# → "Running with cwd=./, key=mykey"

# With --cwd: active mode
myapp --cwd /tmp
# → "Running with cwd=/tmp, key=none"

# With both options: active mode
myapp --cwd /tmp --key mykey
# → "Running with cwd=/tmp, key=mykey"
```

This pattern is ideal for development tools, build systems, or any CLI where you want to guide users to provide at least some configuration while still supporting sensible defaults once they start configuring.

### Pass-through options for wrapper CLIs

_This API is available since Optique 0.8.0._

When building wrapper tools that need to forward unknown options to an underlying command, the [`passThrough()`](#passthrough-parser) parser captures unrecognized options without validation errors.

> [!NOTE] By default, `passThrough()` uses the `"equalsOnly"` format, which only captures `--opt=val` style options. Options like `--foo bar` will fail. See [Choosing the right format](#choosing-the-right-format) below for alternatives.

#### Basic wrapper pattern

A common use case is wrapping another CLI tool while adding your own options:

```ts
import { object } from "@optique/core/constructs";
import { argument, option, passThrough } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  debug: option("--debug"),
  config: option("-c", "--config", string({ metavar: "FILE" })),
  // Default format is "equalsOnly", captures --opt=val only
  extraOpts: passThrough(),
});

const result = run(parser);

// Use result.extraOpts to pass through to the underlying tool
```

The key insight is that `passThrough()` has the _lowest priority_ (−10), so your explicit options are always matched first. Only truly unrecognized options are captured in the pass-through array.

#### Subcommand-specific pass-through

Use [`seq()`](#seq-parser) to require a program name before forwarding the remaining tokens. This wrapper accepts its own `--sudo` option before the program name:

```ts
import { object, or, seq } from "@optique/core/constructs";
import { map } from "@optique/core/modifiers";
import { argument, command, constant, option, passThrough } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = or(
  // Local command with known options
  command(
    "local",
    object({
      action: constant("local"),
      port: option("-p", "--port", integer()),
      host: option("-h", "--host", string()),
    }),
  ),
  command(
    "exec",
    map(
      seq(
        object({
          action: constant("exec"),
          sudo: option("-s", "--sudo"),
        }),
        argument(string({ metavar: "PROGRAM" })),
        passThrough({ format: "greedy" }),
      ),
      ([options, program, args]) => ({ ...options, program, args }),
    ),
  ),
);

const result = run(parser, { help: "both" });

if (result.action === "exec") {
  // result.args contains all remaining tokens
  // Run result.program with result.args; result.sudo is the wrapper's own option
}
```

Once greedy capture starts, every remaining token goes into `args`, including tokens that match the wrapper's own options, such as `--sudo` and `--help`. `map()` converts the tuple returned by `seq()` into an object with named fields.

```bash
demo exec --help                      # Show the exec command's help
demo exec --sudo my-program arg1      # Enable sudo; forward arg1
demo exec my-program --help           # Forward --help to my-program
demo exec my-program --sudo           # Forward --sudo to my-program
```

In an `object()`, placing `argument()` before `passThrough()` does not require the argument to match first. `argument()` rejects option-like tokens such as `--help`, so the greedy parser can consume `--help` instead. Built-in help only handles tokens left unconsumed by your parser. `seq()` keeps pass-through inactive until the program name is parsed, so `demo exec --help` displays help even though `PROGRAM` is missing.

An options terminator (`--`) immediately after `PROGRAM` is consumed by `seq()` before greedy capture starts: `demo exec my-program -- --help` puts only `["--help"]` in `args`. A `--` encountered after capture has started is kept, so `demo exec my-program arg1 -- --help` puts `["arg1", "--", "--help"]` in `args`.

#### Choosing the right format

The `passThrough()` parser supports three capture formats:

`"equalsOnly"` (default) : Only captures `--opt=val` format. The safest choice when you need to distinguish between options and positional arguments:

    ```ts
    import { passThrough } from "@optique/core/primitives";
    const parser = passThrough({ format: "equalsOnly" });
    // Captures: --foo=bar, --baz=123
    // Rejects: --foo bar, --verbose
    ```

`"nextToken"` : Captures `--opt val` as two tokens when the value doesn't look like an option. Good for wrapping tools that use space-separated values:

    ```ts
    import { passThrough } from "@optique/core/primitives";
    const parser = passThrough({ format: "nextToken" });
    // --foo bar → ["--foo", "bar"]
    // --foo --bar → ["--foo", "--bar"] (--bar is a separate option)
    ```

`"greedy"` : Captures _all_ remaining tokens. Use for proxy/wrapper tools where everything after a certain point should pass through:

    ```ts
    import { passThrough } from "@optique/core/primitives";
    const parser = passThrough({ format: "greedy" });
    // git commit -m "message" → ["git", "commit", "-m", "message"]
    ```

> [!CAUTION] Once greedy capture starts, it consumes all remaining tokens. Putting `passThrough()` last in an `object()` does not determine where capture starts. Use `seq()` when a required argument must precede pass-through, as in the [wrapper example](#subcommand-specific-pass-through) above.

### “Did you mean?” for value typos

_This feature is available since Optique 1.2.0._

When a user mistypes an option value—`--mode devo` instead of `dev`—the default error only lists valid choices. The `suggest` option on `choice()` appends a “Did you mean?” hint using the existing Levenshtein distance machinery, without any extra dependencies.

#### Basic usage with `suggest: "nearest"`

```ts
import { choice } from "@optique/core/valueparser";
const mode = choice(["dev", "staging", "prod"], { suggest: "nearest" });
```

A typo now produces:

```bash
$ myapp --mode devo
Error: Expected one of dev, staging, and prod, but got devo.

Did you mean "dev"?
```

#### Custom filtering with the function form

The function form gives full control. It receives the raw input and the full choices array, so you can apply domain-specific logic—for example, only suggest choices that share a prefix with the input:

```ts
import { choice } from "@optique/core/valueparser";
const env = choice(["development", "staging", "production"], {
  suggest(input, choices) {
    // Only suggest choices that start with the same first letter.
    return choices.filter((c) => c[0] === input[0]);
  },
});
```

Return `undefined` or an empty array to suppress the hint entirely.

#### Custom value parsers using `appendValueHint`

If you build a value parser with its own closed candidate set, you can add the same hint without re-implementing distance logic. Import `appendValueHint` from `@optique/core/suggestion`:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { appendValueHint } from "@optique/core/suggestion";
import { message } from "@optique/core/message";

const PALETTE = ["crimson", "emerald", "sapphire", "amber"] as const;

function paletteColor(): ValueParser<"sync", string> {
  return {
    mode: "sync",
    metavar: "COLOR",
    placeholder: "crimson",
    parse(input: string): ValueParserResult<string> {
      if ((PALETTE as readonly string[]).includes(input)) {
        return { success: true, value: input };
      }
      const base = message`Unknown color: ${input}.`;
      return {
        success: false,
        error: appendValueHint(base, input, PALETTE),
      };
    },
    format(value: string): string {
      return value;
    },
  };
}
```

`appendValueHint(base, input, candidates, options?)` returns `base` unchanged when no candidate is close enough, so there is no need for an extra conditional.

#### When not to use suggestions

Very large candidate sets can produce noisy suggestions. If your enum has dozens or hundreds of entries, set tight thresholds to keep the output clean:

```ts
import { choice } from "@optique/core/valueparser";
// Only suggest when distance ≤ 1 and cap at 2 hints.
const lang = choice(["en", "es", "fr", "de", "zh", "ja", "ko"], {
  suggest: { maxDistance: 1, maxSuggestions: 2 },
});
```

Or keep the default `suggest: "never"` and rely on the choices list in the error message instead.

### Shell completion patterns

_This API is available since Optique 0.6.0._

Modern CLI applications benefit from intelligent shell completion that helps users discover available options and reduces typing errors. Optique provides built-in completion support that integrates seamlessly with your parser definitions.

#### Basic completion setup

Enable completion for any CLI application by adding the `completion` option:

```ts
import { object } from "@optique/core/constructs";
import { argument, option } from "@optique/core/primitives";
import { string, choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({
  format: option("-f", "--format", choice(["json", "yaml", "xml"])),
  output: option("-o", "--output", string({ metavar: "FILE" })),
  verbose: option("-v", "--verbose"),
  input: argument(string({ metavar: "INPUT" })),
});

const config = run(parser, { completion: "both" });
```

This automatically provides intelligent completion for:

- Option names: `--format`, `--output`, `--verbose`
- Choice values: `--format json`, `--format yaml`
- Help integration: `--help` is included in completions

#### Custom value parser suggestions

Create value parsers with domain-specific completion suggestions:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import type { Suggestion } from "@optique/core/parser";
import { message } from "@optique/core/message";

// Custom parser for log levels with intelligent completion
function logLevel(): ValueParser<"sync", string> {
  const levels = ["error", "warn", "info", "debug", "trace"];

  return {
    mode: "sync",
    metavar: "LEVEL",
    placeholder: "",
    parse(input: string): ValueParserResult<string> {
      if (levels.includes(input.toLowerCase())) {
        return { success: true, value: input.toLowerCase() };
      }
      return {
        success: false,
        // Note: For proper formatting of choice lists, see the "Formatting choice lists"
        // section in the Concepts guide on Messages
        error: message`Invalid log level: ${input}. Valid levels: ${levels.join(", ")}.`,
      };
    },
    format(value: string): string {
      return value;
    },
    *suggest(prefix: string): Iterable<Suggestion> {
      for (const level of levels) {
        if (level.startsWith(prefix.toLowerCase())) {
          yield {
            kind: "literal",
            text: level,
            description: message`Set log level to ${level}`,
          };
        }
      }
    },
  };
}
```

#### Async completion sources

When completion candidates must be fetched at runtime—Docker tags, Kubernetes resources, GitHub issues, or remote config values—implement `suggest()` as an async generator:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import type { Suggestion } from "@optique/core/parser";
import { message } from "@optique/core/message";
function dockerTag(image: string): ValueParser<"async", string> {
  return {
    mode: "async",
    metavar: "TAG",
    placeholder: "latest",
    async parse(input: string): Promise<ValueParserResult<string>> {
      if (!/^[\w][\w.-]{0,127}$/.test(input)) {
        return { success: false, error: message`Invalid tag: ${input}.` };
      }
      return { success: true, value: input };
    },
    format(value: string): string {
      return value;
    },
    async *suggest(prefix: string): AsyncIterable<Suggestion> {
      try {
        // Guard against path-traversal: require exactly namespace/repository;
        // encodeURIComponent does not encode dots so "." and ".." must be
        // rejected explicitly.
        const imageSegments = image.split("/");
        if (
          imageSegments.length !== 2 ||
          imageSegments.some((s) => s === "" || s === "." || s === "..")
        )
          return;
        const [ns, name] = imageSegments.map(encodeURIComponent);
        const resp = await fetch(`https://hub.docker.com/v2/repositories/${ns}/${name}/tags/`);
        if (!resp.ok) return;
        const { results } = (await resp.json()) as {
          readonly results: { readonly name: string }[];
        };
        for (const { name } of results) {
          if (name.startsWith(prefix)) {
            yield { kind: "literal", text: name };
          }
        }
      } catch {
        // Swallow errors — completion is best-effort.
      }
    },
  };
}
```

Key rules for async suggesters:

- Wrap the entire body in `try`/`catch`. Network failures must never propagate as uncaught exceptions into the user's shell.
- Only yield items whose `text.startsWith(prefix)`.
- Add a `description` field for richer shells (zsh, fish, PowerShell, Nushell).

For a real-world reference, see the Git integration, which uses async suggestion for branches, tags, commits, and remotes. The full contract—combining sources, bounding lookups, and enriching descriptions—is documented in the [completion concepts guide](#async-completion-sources).

#### Multi-command CLI with rich completion

Complex CLI tools with subcommands benefit greatly from completion:

```ts
import { object, or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string, choice } from "@optique/core/valueparser";
import { run } from "@optique/run";

const serverCommand = command(
  "server",
  object({
    action: constant("server"),
    port: optional(option("-p", "--port", string())),
    host: optional(option("-h", "--host", string())),
    env: optional(option("--env", choice(["dev", "staging", "prod"]))),
  }),
);

const buildCommand = command(
  "build",
  object({
    action: constant("build"),
    target: argument(choice(["web", "mobile", "desktop"])),
    mode: optional(option("--mode", choice(["debug", "release"]))),
    output: optional(option("-o", "--output", string())),
  }),
);

const parser = or(serverCommand, buildCommand);

const config = run(parser, { completion: "both" });
```

This provides completion for:

- Command names: `server`, `build`
- Command-specific options: `--port` only for server, `--mode` only for build
- Enum values: `--env dev`, `--mode release`
- Context-aware suggestions based on the current command

#### File path completion integration

For file and directory arguments, Optique delegates to native shell completion:

```ts
import { object } from "@optique/core/constructs";
import { argument, option } from "@optique/core/primitives";
import { path } from "@optique/run/valueparser";
import { run } from "@optique/run";

const parser = object({
  config: option(
    "-c",
    "--config",
    path({
      extensions: [".json", ".yaml"],
      type: "file",
    }),
  ),
  outputDir: option(
    "-o",
    "--output",
    path({
      type: "directory",
    }),
  ),
  input: argument(
    path({
      extensions: [".md", ".txt"],
      type: "file",
    }),
  ),
});

const config = run(parser, { completion: "both" });
```

The `path()` value parser automatically provides:

- Native file system completion using shell built-ins
- Extension filtering (_.json_, _.yaml_ files only)
- Type filtering (files vs directories)
- Proper handling of spaces, special characters, and symlinks

#### Installation and usage

Once completion is enabled, users install it with simple commands:

```bash
# Generate and install Bash completion
myapp completion bash > ~/.bashrc.d/myapp.bash
source ~/.bashrc.d/myapp.bash
```

```zsh
# Generate and install zsh completion
myapp completion zsh > ~/.zsh/completions/_myapp
```

```fish
# Generate and install fish completion
myapp completion fish > ~/.config/fish/completions/myapp.fish
```

```powershell
# Generate and install PowerShell completion
myapp completion pwsh > myapp-completion.ps1
```

The completion system leverages the same parser structure used for argument validation, ensuring suggestions always stay synchronized with your CLI's actual behavior without requiring separate maintenance.

Users then benefit from intelligent completion:

```bash
myapp <TAB>                    # Shows: server, build, help
myapp server --<TAB>           # Shows: --port, --host, --env, --help
myapp server --env <TAB>       # Shows: dev, staging, prod
myapp build <TAB>              # Shows: web, mobile, desktop
```

### Hidden and deprecated options

As CLIs evolve, you may need to deprecate old options while maintaining backward compatibility, or add internal debugging options that shouldn't appear in user-facing documentation. The `hidden` option lets you keep parsers functional while controlling visibility. Hidden options still consume input normally, so they also still participate in duplicate option-name validation:

- `hidden: true`: hide from usage, help entries, completions, and “Did you mean?” suggestions
- `hidden: "usage"`: hide from usage only
- `hidden: "doc"`: hide from help entries only
- `hidden: "help"`: hide from usage and help entries, but keep completions and “Did you mean?” suggestions

#### Deprecation pattern

When renaming or replacing options, keep the old form working but hide it:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  // The new, preferred option name
  output: optional(
    option("-o", "--output", string(), {
      description: message`Output file path`,
    }),
  ),
  // Legacy option name - still works but hidden from help
  outputLegacy: optional(
    option("--out", string(), {
      hidden: true,
    }),
  ),
});
// Later, merge the values: output ?? outputLegacy
```

This approach ensures existing scripts using `--out` continue to work while new users learn the preferred `--output` form.

If you keep a hidden legacy option, it still reserves that option name inside the same combinator. A visible parser using the same name is still treated as a duplicate unless you explicitly opt out with `allowDuplicates: true`.

#### Internal debugging options

Add options for debugging or development that shouldn't clutter the help:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { flag, option } from "@optique/core/primitives";
import { integer } from "@optique/core/valueparser";

const parser = object({
  verbose: flag("-v", "--verbose", {
    description: message`Enable verbose output`,
  }),
  // Developer-only options
  traceRequests: flag("--trace-requests", { hidden: true }),
  mockDelay: withDefault(option("--mock-delay", integer(), { hidden: true }), 0),
});
```

Developers who know about these options can use them, but they won't appear in `--help` output or shell completions.

#### Undocumented but completion-discoverable flags

Use `hidden: "help"` when you want to keep an option out of usage/help text without removing it from shell completion:

```ts
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const parser = object({
  profile: option("--profile", string()),
  // Not shown in usage/help, but still suggested by completion
  debugTransport: option("--debug-transport", string(), { hidden: "help" }),
});
```

#### Experimental features

Hide features that aren't ready for general use:

```ts
import { object, or } from "@optique/core/constructs";
import { argument, command, constant, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";

const commands = or(
  command(
    "build",
    object({
      type: constant("build"),
      target: option("--target", string()),
    }),
  ),
  command(
    "test",
    object({
      type: constant("test"),
      pattern: argument(string()),
    }),
  ),
  // Experimental - not yet documented
  command(
    "experimental-watch",
    object({
      type: constant("watch"),
      paths: argument(string()),
    }),
    { hidden: true },
  ),
);
```

Hidden commands work normally but don't appear in command listings or get suggested in “Did you mean?” errors.

### Advanced patterns

The cookbook patterns can be combined to create sophisticated CLI interfaces:

```ts
import { merge, object } from "@optique/core/constructs";
import { multiple, withDefault } from "@optique/core/modifiers";
import { argument, command, constant, flag, option } from "@optique/core/primitives";
import { keyValue, string } from "@optique/core/valueparser";
// Combining subcommands with dependent options and key–value pairs
const deployCommand = command(
  "deploy",
  merge(
    object({
      action: constant("deploy"),
      environment: argument(string()),
    }),
    withDefault(
      object({
        dryRun: flag("--dry-run"),
        vars: multiple(option("--var", keyValue())),
        confirm: option("--confirm"),
      }),
      { dryRun: false },
    ),
  ),
);
```

This creates a deploy command that:

- Requires an environment argument
- Supports key–value variables
- Has optional dry-run mode
- Uses dependent confirmation when not in dry-run mode

### Custom value parser with `normalize()`

_This API is available since Optique 1.0.0._

When a value has multiple valid representations, implement `normalize()` on your value parser so that `withDefault()` can canonicalize default values. This example creates a parser for hexadecimal color codes that normalizes case and optional `#` prefixes:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { message } from "@optique/core/message";

function hexColor(): ValueParser<"sync", string> {
  const pattern = /^#?([0-9a-f]{6})$/i;

  return {
    mode: "sync",
    metavar: "COLOR",
    placeholder: "#000000",
    parse(input: string): ValueParserResult<string> {
      const match = input.match(pattern);
      if (match) {
        return { success: true, value: `#${match[1].toLowerCase()}` };
      }
      return {
        success: false,
        error: message`Expected a hex color like #ff0000, but got ${input}.`,
      };
    },
    format(value: string): string {
      return value;
    },
    normalize(value: string): string {
      const match = value.match(pattern);
      return match ? `#${match[1].toLowerCase()}` : value;
    },
  };
}
```

With `normalize()` in place, `withDefault()` automatically canonicalizes the default value:

```ts
import type { ValueParser, ValueParserResult } from "@optique/core/valueparser";
import { message } from "@optique/core/message";
function hexColor(): ValueParser<"sync", string> {
  const pattern = /^#?([0-9a-f]{6})$/i;
  return {
    mode: "sync",
    metavar: "COLOR",
    placeholder: "#000000",
    parse(input: string): ValueParserResult<string> {
      const match = input.match(pattern);
      if (match) return { success: true, value: `#${match[1].toLowerCase()}` };
      return { success: false, error: message`Invalid.` };
    },
    format(v: string): string {
      return v;
    },
    normalize(value: string): string {
      const match = value.match(pattern);
      return match ? `#${match[1].toLowerCase()}` : value;
    },
  };
}
import { withDefault } from "@optique/core/modifiers";
import { parse } from "@optique/core/parser";
import { option } from "@optique/core/primitives";

const parser = withDefault(
  option("--bg-color", hexColor()),
  "FF8800", // no "#" prefix, uppercase
);

const result = parse(parser, []);
// result.value is "#ff8800", normalized from "FF8800"
```

### Design principles

These patterns demonstrate several key principles for designing CLI parsers:

#### Composition over configuration

Instead of complex configuration objects, combine simple parsers using combinators like [`or()`](#or-parser), [`merge()`](#merge-parser), and [`multiple()`](#multiple-parser). Each combinator has a single, well-defined purpose.

#### Type-driven design

Use TypeScript's type system to enforce correct usage. Discriminated unions, conditional types, and literal types prevent runtime errors by catching mistakes at compile time.

#### Separation of concerns

Separate parsing logic from presentation logic. Use [`group()`](#group-parser) for help organization, [`withDefault()`](#withdefault-parser) for fallback behavior, and [`map()`](#map-parser) for data transformation.

#### Progressive disclosure

Start with simple parsers and add complexity through composition. A basic flag becomes a mutually exclusive choice, which becomes a grouped set of options, which becomes part of a larger command structure.

#### Fail-safe defaults

Always consider what happens when optional inputs are missing. Use [`withDefault()`](#withdefault-parser) to provide sensible fallbacks and [`optional()`](#optional-parser) when absence is meaningful.

## Default value patterns

These recipes cover fallback values that are computed from parsed input or runtime state.

### Derived defaults from parsed options

_This API is available since Optique 1.2.0._

Sometimes one option has a natural fallback based on another option. For example, a build tool might require a project root, then default its cache directory to a path inside that root unless the user overrides it explicitly.

Use `createDerivedDefaults()` to compute those fallback values from the first-pass parse result, then wrap the option that should receive the fallback with `bindDerivedDefault()`:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { bindDerivedDefault, createDerivedDefaults } from "@optique/derived-defaults";
import { runAsync } from "@optique/run";

const derived = createDerivedDefaults({
  cacheDir: (parsed: { readonly projectRoot?: string; readonly profile?: string }) => {
    if (parsed.projectRoot == null) return undefined;
    const profile = parsed.profile ?? "default";
    return `${parsed.projectRoot}/.cache/${profile}`;
  },
});

const parser = object({
  projectRoot: option("--project-root", string({ metavar: "DIR" })),
  profile: optional(option("--profile", string({ metavar: "NAME" }))),
  cacheDir: bindDerivedDefault(option("--cache-dir", string({ metavar: "DIR" })), {
    context: derived.context,
    key: "cacheDir",
    defaultDescription: message`derived from --project-root`,
  }),
});

const result = await runAsync(parser, {
  args: ["--project-root", "/work/api", "--profile", "ci"],
  contexts: [derived.context],
});

console.log(result.cacheDir); // "/work/api/.cache/ci"
```

The priority order is: CLI argument > derived default > static default > error. In this example, `--cache-dir /tmp/cache` would win over the computed path. The `defaultDescription` option only affects help text; the actual fallback value still comes from the resolver.

For more details, see [derived defaults](#derived-defaults).

### Deferred handler-time values

_This API is available since Optique 1.2.0._

The fallbacks above run while parsing. Some values should wait. A token might come from an interactive prompt, or a lookup that only the deployment branch of a command ever reaches. [`deferredValue()`](#deferredvalue-parser) keeps the value the wrapped parser produces, but leaves the fallback unresolved until the handler calls for it.

The parsed field becomes a function. Calling it returns the value the wrapped parser produced, or runs the fallback when it produced none. Because the fallback runs at handler time, a failing prompt is a handler error rather than a parse error, and a branch that never asks for the value never pays for it.

```ts
import { object } from "@optique/core/constructs";
import { deferredValue, withDefault } from "@optique/core/modifiers";
import { message } from "@optique/core/message";
import { flag, option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { print, run } from "@optique/run";
declare function promptForApiToken(serviceName: string): Promise<string>;
declare function deploy(serviceName: string, apiToken: string): Promise<void>;
const parser = object({
  deploy: withDefault(flag("--deploy"), false),
  serviceName: option("--service-name", string({ metavar: "NAME" })),
  apiToken: deferredValue(
    option("--api-token", string({ metavar: "TOKEN" })),
    ({ serviceName }: { readonly serviceName: string }) => promptForApiToken(serviceName),
    { memoize: true },
  ),
});

const result = run(parser);

// Parsing never runs the fallback; apiToken is a function, not a string.
if (result.deploy) {
  // Resolve the token only on this branch and pass it on; never log a secret.
  const apiToken = await result.apiToken({ serviceName: result.serviceName });
  await deploy(result.serviceName, apiToken);
  print(message`Deployed ${result.serviceName}.`);
}
```

A readonly `source` property on the field reports whether the value was `"specified"` or came from the `"fallback"`, without running the function. Pass `{ memoize: true }` to reuse the first resolved fallback value across calls; a rejected fallback is retried rather than cached.

This differs from the derived defaults above: a derived default is computed during a second parse pass and the field stays a plain value, while a deferred value is resolved by the handler and the field is a function. The repository includes a runnable version of this pattern in _examples/patterns/deferred-values.ts_. For more details, see the [`deferredValue()`](#deferredvalue-parser) modifier.

## Application structure patterns

These recipes use packages that sit above individual parsers and help shape a larger CLI application.

### File-based command discovery

When a command tree grows beyond a handful of branches, keeping every command inside one `or(command(...))` expression can make the entry point do too much. The _@optique/discover_ package lets each command live in its own module with its parser, help metadata, and handler.

> [!WARNING] This pattern discovers and imports command modules at runtime. It works best when those command files are present beside the running CLI. For CLIs that rely on tree shaking, static bundling, or single-file executable packaging, import command modules manually and pass them to `runProgram()` with `commands`.

Put command modules under a directory:

```ts
// commands/build.ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand } from "@optique/discover/command";

export default defineCommand({
  parser: object({
    target: withDefault(option("--target", string()), "app"),
  }),
  metadata: {
    brief: message`Build the project.`,
  },
  handler(value) {
    console.log(`Building ${value.target}.`);
  },
});
```

Then point `runProgram()` at the command directory:

```ts
import { message } from "@optique/core/message";
import { runProgram } from "@optique/discover";

await runProgram({
  dir: new URL("./commands/", import.meta.url),
  metadata: {
    name: "tasks",
    version: "1.0.0",
    brief: message`Project task runner.`,
  },
});
```

For a bundled CLI, add a path to each command definition and import the command modules manually:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand, runProgram } from "@optique/discover";

const build = defineCommand({
  path: ["build"],
  parser: object({
    target: withDefault(option("--target", string()), "app"),
  }),
  metadata: {
    brief: message`Build the project.`,
  },
  handler(value) {
    console.log(`Building ${value.target}.`);
  },
});

await runProgram({
  commands: [build],
  metadata: {
    name: "tasks",
    version: "1.0.0",
    brief: message`Project task runner.`,
  },
});
```

With this layout:

```text
commands/
  build.ts
  deploy.ts
  release/
    notes.ts
```

the file paths become command paths:

```bash
tasks build
tasks deploy
tasks release notes
```

Use this pattern when the command module is the natural unit of ownership. It keeps the root file focused on program metadata and runner configuration, while each command file owns the parser and the code that acts on its parsed value. The discovered program still gets the usual _@optique/run_ help, version, and shell completion behavior.

The repository also includes a runnable version of this pattern in _examples/patterns/command-discovery.ts_. For the full API details, see [command discovery](#command-discovery).

### Program-level lifecycle hooks

_This API is available since Optique 1.2.0._

`runProgram()` dispatches straight to the matched command's handler. When a whole family of commands needs the same _around-handler_ behavior—opening a log scope, starting a tracing span, lazily booting a resource, printing a “finished in *X*ms” line, reporting failures—that logic should not be copied into every handler or smuggled into a parser. Pass a `hooks` object to `runProgram()` instead. Hooks are opt-in: a `runProgram()` call without them behaves exactly as before.

The `beforeEach` hook runs before each handler and returns a `ProgramHookContext`. It receives the invocation, including the resolved command `path` (populated even when a discovered command omits an explicit `path`). Whatever it stores in `resource` is threaded forward to `afterEach`, to `onError`, and to the handler's second parameter, so the resource never has to live in a module-level variable:

```ts
import { getLogger } from "@logtape/logtape";
import { runProgram } from "@optique/discover";

// A minimal tracing span, standing in for an OpenTelemetry or Sentry span.
interface Span {
  end(): void;
  recordException(error: unknown): void;
}
declare function startSpan(name: string): Span;

interface Telemetry {
  readonly logger: ReturnType<typeof getLogger>;
  readonly span: Span;
}
await runProgram<Telemetry>({
  dir: new URL("./commands/", import.meta.url),
  metadata: { name: "tasks", version: "1.0.0" },
  hooks: {
    beforeEach({ path }) {
      const name = path.length > 0 ? path.join(" ") : "tasks";
      const logger = getLogger(["tasks", name]);
      logger.info("Command started.");
      const resource: Telemetry = { logger, span: startSpan(name) };
      return { resource };
    },
    afterEach(context) {
      const resource = context.resource;
      if (resource == null) return;
      const { logger, span } = resource;
      logger.info("Command finished.");
      span.end();
    },
    onError(context, error) {
      const resource = context.resource;
      if (resource == null) return;
      const { logger, span } = resource;
      logger.error("Command failed.", { error });
      span.recordException(error);
      span.end();
    },
  },
});
```

The `Telemetry` type argument checks what `beforeEach` returns and gives `afterEach` and `onError` the same resource type. The property remains optional because `beforeEach` may fail or return no context. When commands are passed directly, the type argument also checks handlers that fall back to the program-level context; a command with its own `beforeEach` keeps its separately inferred resource type.

A handler reads the resource through its second parameter. Existing single-argument handlers keep working unchanged; only the ones that need the resource declare it:

```ts
import { getLogger } from "@logtape/logtape";
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { defineCommand, type ProgramHookContext } from "@optique/discover/command";

interface Telemetry {
  readonly logger: ReturnType<typeof getLogger>;
}
export default defineCommand({
  parser: object({
    target: withDefault(option("--target", string()), "app"),
  }),
  metadata: { brief: message`Build the project.` },
  handler(value, context?: ProgramHookContext<Telemetry>) {
    context?.resource?.logger.info("Building {target}.", {
      target: value.target,
    });
  },
});
```

#### Per-command preflight

When only one command needs its own setup—for example, a `deploy` command that always refreshes an auth token—put the hooks on the command definition instead of the program. Command-level hooks nest inside the program-level ones, so the program hook still wraps every command:

```ts
import { object } from "@optique/core/constructs";
import { message } from "@optique/core/message";
import { option } from "@optique/core/primitives";
import { choice } from "@optique/core/valueparser";
import { defineCommand } from "@optique/discover/command";

interface TokenRefresher {
  release(): void;
}
declare function refreshAuthToken(): TokenRefresher;
export default defineCommand({
  parser: object({
    environment: option("--env", choice(["staging", "production"])),
  }),
  metadata: { brief: message`Deploy the project.` },
  hooks: {
    beforeEach() {
      return { resource: refreshAuthToken() };
    },
    afterEach(context) {
      context.resource?.release();
    },
  },
  handler(value) {
    console.log(`Deploying to ${value.environment}.`);
  },
});
```

Because this command defines its own `beforeEach`, its handler receives the command-level resource; a command without command-level hooks receives the program-level one. The execution order when both levels are present is:

```mermaid
flowchart TB
  pb["program.beforeEach"] --> cb["command.beforeEach"] --> h["handler"]
  h -- success --> ca["command.afterEach"] --> pa["program.afterEach"]
  h -- failure --> ce["command.onError"] --> pe["program.onError"]
```

#### Parser errors versus handler errors

Hooks wrap the _handler_, not the parser. A _parser error_—a missing option or a bad value—is detected before any handler runs and is printed by _@optique/run_'s error display; `beforeEach` never fires for it. A _handler error_—anything the handler, `beforeEach`, or `afterEach` throws or rejects— is passed to `onError`. `onError` is for observation and cleanup only: `runProgram()` re-throws the original error after it resolves, so the process still exits with the same non-zero code it would without hooks. Command-level hooks run before program-level hooks on the way out, so the most specific cleanup happens first.

The repository includes a runnable version of this pattern in _examples/patterns/program-hooks.ts_. For the hook contract and ordering, see [lifecycle hooks](#lifecycle-hooks).

## Application helper patterns

These recipes collect small pieces of application code that usually grow around a parser: domain types for parsed values, runner settings shared by several entry points, build metadata, and the input and output arguments of a file converter. They use only existing _@optique/core_ and _@optique/run_ APIs.

### Path objects from validated paths

_This API is available since Optique 1.2.0._

The [`path()`](#path-parser) value parser returns a string. Many applications prefer to pass a richer path object through the rest of their code, either from a path library or a type of their own. Wrap `path()` with [`transform()`](#transform-combinator) to convert the validated string once, at the parser boundary:

```ts
import { basename, join } from "node:path";
import { transform } from "@optique/core/valueparser";
import { path, type PathOptions } from "@optique/run/valueparser";

/** A minimal application-owned path type. */
class AppPath {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }

  get name(): string {
    return basename(this.value);
  }

  join(...segments: readonly string[]): AppPath {
    return new AppPath(join(this.value, ...segments));
  }

  toString(): string {
    return this.value;
  }
}

function appPath(options: PathOptions = {}) {
  return transform(path(options), {
    map: (value) => new AppPath(value),
    unmap: (value) => value.value,
  });
}
```

The wrapped `path()` still does all of the validation, and its error messages are unchanged. For command-line input, `map()` runs only after `path()` has accepted the value, so the class receives paths that passed the checks you asked for. The inverse `unmap()` function turns an `AppPath` back into command-line text. Optique uses it whenever it needs to show a value as input, such as `format()` or a default value displayed in help.

`transform()` also keeps the wrapped parser's metavar and completion suggestions. Shells therefore still offer native file and directory completion for these arguments, as described in [file path completion integration](#file-path-completion-integration).

Small presets on top of `appPath()` keep common checks consistent across commands:

```ts
import { transform } from "@optique/core/valueparser";
import { path, type PathOptions } from "@optique/run/valueparser";

class AppPath {
  readonly value: string;
  constructor(value: string) {
    this.value = value;
  }
  join(...segments: readonly string[]): AppPath {
    return new AppPath(`${this.value}/${segments.join("/")}`);
  }
}

function appPath(options: PathOptions = {}) {
  return transform(path(options), {
    map: (value) => new AppPath(value),
    unmap: (value) => value.value,
  });
}
import { object } from "@optique/core/constructs";
import { withDefault } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { run } from "@optique/run";

interface PresetOptions {
  readonly metavar?: PathOptions["metavar"];
  readonly extensions?: readonly string[];
}

function inputFile(options: PresetOptions = {}) {
  return appPath({ ...options, mustExist: true, type: "file" });
}

function inputDirectory(options: Omit<PresetOptions, "extensions"> = {}) {
  return appPath({ ...options, mustExist: true, type: "directory" });
}

const parser = object({
  source: argument(inputFile({ metavar: "SOURCE", extensions: [".md"] })),
  assets: withDefault(
    option("--assets", inputDirectory({ metavar: "DIR" })),
    new AppPath("assets"),
  ),
});

const config = run(parser, { help: "option", showDefault: true });
const logo = config.assets.join("logo.svg");
```

With `showDefault: true`, the help text renders the default through `unmap()` and `path()`'s `format()`, so it shows the path text rather than an object:

```bash
$ build --help
Usage: build [--assets DIR] SOURCE
       build --help

  --assets DIR                 ["assets"]
  SOURCE
  --help                      Show help information.
```

Note that the `type` option is only checked against the filesystem when `mustExist: true` is also set. Without `mustExist`, `path({ type: "file" })` accepts a directory or a path that does not exist yet; `type` then only affects completion and whether `extensions` applies. The presets above set both options together for that reason.

A default value is not parsed, so `withDefault()` does not run the existence check for `new AppPath("assets")`. If the default must exist, check it in the application before using it, or make the option required instead.

Keep the transformation reversible. If `map()` resolves the input to an absolute path, for example, `unmap()` returns that absolute path, and help or `format()` will show it instead of what the user typed. That is fine as long as the result is still a valid input for the wrapped `path()` parser.

### Shared runner options across entry points

A project often has more than one place that calls `run()`: the main executable, a second binary in the same package, a development script, and tests. Each of them should expose the same help, version, and completion entries, or users will find `--version` working in one place and not in another. Put those settings in a small factory and let each entry point supply only what differs:

```ts
import type { RunOptions } from "@optique/run";

export function sharedRunOptions(version: string) {
  return {
    help: "option",
    version: { value: version, option: { names: ["-V", "--version"] } },
    completion: "option",
    showDefault: true,
  } as const satisfies RunOptions;
}
```

The `satisfies` operator checks the object against `RunOptions` without widening it, so a misspelled key or an invalid mode fails at compile time while each property keeps its precise type. The factory takes the version as a parameter rather than importing it, so the same function works for every binary and for tests that pin a fixed value.

The factory deliberately leaves out `args`, `stdout`, `stderr`, and `onExit`. Those describe one invocation, not the application, so pass them where the invocation happens:

```ts
import type { RunOptions } from "@optique/run";
function sharedRunOptions(version: string) {
  return {
    help: "option",
    version: { value: version, option: { names: ["-V", "--version"] } },
    completion: "option",
    showDefault: true,
  } as const satisfies RunOptions;
}
const output: string[] = [];
import { object } from "@optique/core/constructs";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";

const parser = object({ input: argument(string({ metavar: "FILE" })) });

// The executable reads process.argv and writes to the terminal:
const config = run(parser, sharedRunOptions("1.2.3"));

// A test supplies its own arguments and captures output instead.  onExit
// must not return, so it records the code and throws to stop the run:
let exitCode: number | undefined;
try {
  run(parser, {
    ...sharedRunOptions("0.0.0-test"),
    args: ["--version"],
    stdout: (text) => output.push(text),
    onExit: (code) => {
      exitCode = code;
      throw new Error(`Exited with ${code}.`);
    },
  });
} catch (error) {
  if (exitCode == null) throw error;
}
// Now output is ["0.0.0-test"] and exitCode is 0.
```

For tests, [`captureRun()`](#testing-a-run) from _@optique/testing/run_ supplies the output and exit callbacks itself and accepts the rest of the shared options unchanged.

#### Option and subcommand forms

Each of `help`, `version`, and `completion` can be offered as an option (`--help`), a subcommand (`help`), or both. The choice depends on the shape of the CLI:

- The _option form_ fits single-purpose tools, especially those whose positional arguments accept arbitrary text. Built-in entries are only recognized when the parser leaves the token unconsumed, so a tool that takes a positional file name reads `mytool help` as a file named _help_.
- The _subcommand form_ fits tools built around subcommands, where `mytool help deploy` and `mytool completion bash` read naturally next to the other commands.

A factory can take the form as a parameter so each binary picks the one that matches its parser:

```ts
import type { RunOptions } from "@optique/run";

export function sharedRunOptions(version: string, form: "option" | "both" = "option") {
  return {
    help: form,
    version: form === "both" ? { value: version, command: true, option: true } : version,
    completion:
      form === "both"
        ? {
            command: { names: ["completion", "completions"], group: "Other" },
            option: true,
          }
        : "option",
  } as const satisfies RunOptions;
}
```

Option names are given with `names`, all of which appear in help. For commands, the first name is shown and the remaining ones are hidden aliases, which is how the `completions` spelling above stays accepted without cluttering help. `group` moves the completion command under its own help heading. See [help system options](#help-system-options), [version system options](#version-system-options), and [command name customization](#command-name-customization-1) for the full set of sub-options.

#### Program names

Leave `programName` out of the shared options unless the application needs a fixed name. When it is omitted, `run()` uses the file name of the script being executed (the base name of `process.argv[1]`), and a `Program` supplies its metadata name instead. That keeps each entry point's help accurate without coordination. Under Node.js and Deno, a command installed as a symbolic link to the script, which is what npm does on POSIX systems, shows the link's name.

Other launch paths report the script's own file name: `node dist/cli.js`, npm's command shims on Windows, Bun (which resolves the symbolic link before setting `process.argv[1]`), and some bundled or compiled executables. If help must always show the published command name, set `programName` for that entry point, or give the `Program` a metadata name. Because it differs between binaries, it belongs next to the `run()` call rather than in the shared factory.

### Build-generated version strings

The `version` option of `run()` takes a plain string, so the runner does not care where it comes from. Reading _package.json_ at runtime works for many CLIs, but a release build often wants more: the Git revision it was built from, so a bug report can name the exact commit. Asking Git at runtime is the wrong place for that. An installed CLI usually has no _.git_ directory next to it, and users may not have Git installed at all.

Instead, compute the string while building and write it into a small generated module:

```ts
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));

function gitRevision(): string | undefined {
  try {
    const revision = execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return revision === "" ? undefined : revision;
  } catch {
    // Git is missing, or this is not a checkout (e.g., a source tarball).
    return undefined;
  }
}

const revision = process.env.BUILD_REVISION?.trim() || gitRevision();

// SemVer build metadata is dot-separated [0-9A-Za-z-] identifiers:
if (revision != null && !/^[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*$/.test(revision)) {
  throw new TypeError(`Invalid SemVer build metadata: ${revision}`);
}

const buildVersion =
  revision == null ? version : `${version}${version.includes("+") ? "." : "+"}${revision}`;

writeFileSync(
  "src/version.generated.ts",
  "// Generated by scripts/generate-version.ts; do not edit.\n" +
    `export const version = ${JSON.stringify(buildVersion)};\n`,
);
```

The revision goes into the SemVer build metadata after `+` (or after the existing metadata, separated by `.`), so tools that compare versions still see `1.2.3`. An empty `BUILD_REVISION` counts as unset, which is why the script uses `||` rather than `??` there. A value that is not valid build metadata, such as `refs/heads/main`, stops the build instead of producing a version string that SemVer tools reject. The fallback matters as much as the Git call: a build from a source archive without _.git_, or on a machine without Git, still produces the package version. `BUILD_REVISION` lets a CI system or a packager that already knows the revision pass it in directly.

Run the script before compiling or bundling, for example from a `prebuild` script in _package.json_, and add _src/version.generated.ts_ to _.gitignore_. The entry point imports the constant like any other module:

```ts
export const version = "1.2.3+0123456789ab";
import { object } from "@optique/core/constructs";
import { argument } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { run } from "@optique/run";
import { version } from "./version.generated.ts";

const parser = object({ input: argument(string()) });

const config = run(parser, { version });
```

After bundling, the version is a string literal inside the output. Running `mytool --version` neither spawns Git nor reads any file, so the distributed CLI does not need a source checkout. Running from source does need the generated file, so run the script once after cloning, or as part of the development task that starts the CLI.

#### Build timestamps

A build date can be useful in `--version` output, but think twice before adding `new Date()` to the generated module. The current time differs on every build, so two builds of the same commit no longer produce identical output, which defeats [reproducible builds]. If you do want a date, read it from [`SOURCE_DATE_EPOCH`] when the build environment sets it, or use the commit date (`git log -1 --format=%cI`), which is fixed for a given revision. Keep it optional, like the revision, so builds without that information still succeed.

[reproducible builds]: https://reproducible-builds.org/
[`SOURCE_DATE_EPOCH`]: https://reproducible-builds.org/docs/source-date-epoch/

### File conversion with a derived output name

A converter usually takes one required input and an optional output. When the output is omitted, the program derives it from the input, for example _data.tsv_ to _data.csv_:

```ts
import { extname } from "node:path";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { argument, option } from "@optique/core/primitives";
import { run } from "@optique/run";
import { path } from "@optique/run/valueparser";

const parser = object({
  input: argument(path({ metavar: "INPUT", mustExist: true, type: "file" })),
  output: optional(
    option("-o", "--output", path({ metavar: "OUTPUT", type: "file", allowCreate: true })),
  ),
  force: option("-f", "--force"),
});

function deriveOutputPath(input: string): string {
  const extension = extname(input);
  const stem = extension.toLowerCase() === ".tsv" ? input.slice(0, -extension.length) : input;
  return `${stem}.csv`;
}

const config = run(parser, { help: "option" });
const output = config.output ?? deriveOutputPath(config.input);
```

Use `optional()` rather than `withDefault()` here. The fallback depends on another argument, so the application computes it after parsing, where both values are available. The input is validated while parsing; the output only needs an existing parent directory, since it may not exist yet.

Deliberately, the output option does not use `mustNotExist: true`. That check runs during parsing and does not reserve the name, it would reject the path before `--force` could take effect, and it never sees the derived default. Whether to replace an existing file is a decision for the code that writes it, right before it writes.

The repository's _examples/tsv-to-csv_ directory contains the complete program and its tests. Its [README] covers the parts this recipe leaves out: creating the output without racing other processes, `--force`, an optional confirmation prompt for interactive terminals, consistent use of stdout and stderr, and what its same-file protection does and does not catch.

[README]: https://github.com/dahlia/optique/tree/main/examples/tsv-to-csv

## Integration patterns

These recipes use integration packages like _@optique/env_, _@optique/config_, and _@optique/inquirer_.

### Environment variable fallbacks

_This API is available since Optique 1.0.0._

When a CLI argument is not provided, `bindEnv()` from _@optique/env_ checks the corresponding environment variable before falling back to a default.

```ts
import { bindEnv, bool, createEnvContext } from "@optique/env";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

const envContext = createEnvContext({ prefix: "MYAPP_" });

const parser = object({
  host: bindEnv(option("-h", "--host", string()), {
    context: envContext,
    key: "HOST",
    parser: string(),
    default: "localhost",
  }),
  port: bindEnv(option("-p", "--port", integer()), {
    context: envContext,
    key: "PORT",
    parser: integer(),
    default: 3000,
  }),
  debug: bindEnv(option("-d", "--debug", bool()), {
    context: envContext,
    key: "DEBUG",
    parser: bool(),
    default: false,
  }),
});

const result = await runAsync(parser, {
  contexts: [envContext],
});
```

The priority order is: CLI argument > environment variable > default value. With the `MYAPP_` prefix, the parser reads `MYAPP_HOST`, `MYAPP_PORT`, and `MYAPP_DEBUG`.

For more details, see the environment variable guide.

### Config file integration

_This API is available since Optique 0.10.0._

Many CLI tools support configuration files that provide default values for options. The _@optique/config_ package provides type-safe config file integration with automatic fallback handling.

### Basic setup with schema validation

Use a Standard Schema-compatible library (Zod, Valibot, ArkType, etc.) to define your config structure:

```ts
import { z } from "zod";
import { createConfigContext, bindConfig } from "@optique/config";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

// Define the config schema
const configSchema = z.object({
  host: z.string().optional(),
  port: z.number().int().min(1).max(65535).optional(),
  debug: z.boolean().optional(),
});

// Create a config context
const configContext = createConfigContext({ schema: configSchema });

// Build the parser with config bindings
const parser = object({
  config: optional(option("-c", "--config", string())),
  host: bindConfig(option("-h", "--host", string()), {
    context: configContext,
    key: "host",
    default: "localhost",
  }),
  port: bindConfig(option("-p", "--port", integer()), {
    context: configContext,
    key: "port",
    default: 3000,
  }),
  debug: bindConfig(option("-d", "--debug"), {
    context: configContext,
    key: "debug",
    default: false,
  }),
});

// Run with config file support via contexts
const result = await runAsync(parser, {
  contexts: [configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});

// result.host: CLI > config.json > "localhost"
// result.port: CLI > config.json > 3000
```

The `bindConfig()` function wraps a parser to provide fallback behavior:

1.  _CLI argument_ (highest priority): User-provided command-line value
2.  _Config file value_: Loaded from config file if path was specified
3.  _Default value_: Specified in `bindConfig()` options
4.  _Error_: If none of the above and no default

### Type-safe config path extraction

The `getConfigPath` option is type-checked against your parser's result type. TypeScript ensures you're accessing a field that actually exists:

```ts
import { z } from "zod";
import { createConfigContext } from "@optique/config";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

const configSchema = z.object({ host: z.string().optional() });
const configContext = createConfigContext({ schema: configSchema });

const parser = object({
  configFile: optional(option("--config-file", string())),
  host: option("--host", string()),
});

const result = await runAsync(parser, {
  contexts: [configContext],
  contextOptions: {
    // `parsed` is typed as { configFile?: string; host: string }
    getConfigPath: (parsed) => parsed.configFile,
  },
});
```

### Nested config values

For nested config structures, use a function instead of a key:

```ts
import { z } from "zod";
import { createConfigContext, bindConfig } from "@optique/config";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";

const configSchema = z.object({
  server: z
    .object({
      host: z.string(),
      port: z.number(),
    })
    .optional(),
  database: z
    .object({
      connectionString: z.string(),
    })
    .optional(),
});

const configContext = createConfigContext({ schema: configSchema });

// Access nested values with a function
const hostParser = bindConfig(option("--host", string()), {
  context: configContext,
  key: (config) => config.server?.host,
  default: "localhost",
});

const dbParser = bindConfig(option("--db", string()), {
  context: configContext,
  key: (config) => config.database?.connectionString,
});
```

### Custom config file formats

By default, config files are parsed as JSON. For YAML, TOML, or other formats, provide a custom file parser to `createConfigContext()`:

```ts
import { z } from "zod";
import { createConfigContext, bindConfig } from "@optique/config";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { string, integer } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";
import { parse as parseYaml } from "yaml";

const configSchema = z.object({
  host: z.string(),
  port: z.number(),
});

// Pass fileParser when creating the context
const configContext = createConfigContext({
  schema: configSchema,
  fileParser: (contents) => parseYaml(new TextDecoder().decode(contents)),
});

const parser = object({
  config: option("--config", string()),
  host: bindConfig(option("--host", string()), {
    context: configContext,
    key: "host",
    default: "localhost",
  }),
  port: bindConfig(option("--port", integer()), {
    context: configContext,
    key: "port",
    default: 3000,
  }),
});

const result = await runAsync(parser, {
  contexts: [configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});
```

### Combining with environment variables

Use `bindEnv()` from _@optique/env_ together with `bindConfig()` to create a four-level fallback chain. The nesting order determines priority: `bindEnv(bindConfig(option(...)))` gives CLI > env > config > default.

```ts
import { z } from "zod";
import { createConfigContext, bindConfig } from "@optique/config";
import { bindEnv, createEnvContext } from "@optique/env";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { runAsync } from "@optique/run";

const configSchema = z.object({
  host: z.string().optional(),
  port: z.number().int().min(1).max(65535).optional(),
});

const envContext = createEnvContext({ prefix: "MYAPP_" });
const configContext = createConfigContext({ schema: configSchema });

const parser = object({
  config: optional(option("-c", "--config", string())),
  // Priority: CLI > env var > config file > default
  host: bindEnv(
    bindConfig(option("-h", "--host", string()), {
      context: configContext,
      key: "host",
      default: "localhost",
    }),
    { context: envContext, key: "HOST", parser: string() },
  ),
  port: bindEnv(
    bindConfig(option("-p", "--port", integer()), {
      context: configContext,
      key: "port",
      default: 3000,
    }),
    { context: envContext, key: "PORT", parser: integer() },
  ),
});

const result = await runAsync(parser, {
  contexts: [envContext, configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});
```

### Combining with interactive prompts

Use `prompt()` from _@optique/inquirer_ as the outermost wrapper when you want an interactive fallback _after_ checking CLI arguments, environment variables, and config files.

Register the ordinary environment and config contexts with `runAsync()`. `runAsync()` handles the two-pass config lookup before the prompt fallback:

```ts
import { z } from "zod";
import { bindConfig, createConfigContext } from "@optique/config";
import { object } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { bindEnv, createEnvContext } from "@optique/env";
import { prompt } from "@optique/inquirer";
import { runAsync } from "@optique/run";

const configSchema = z.object({
  host: z.string().optional(),
  port: z.number().int().min(1).max(65535).optional(),
});

const envContext = createEnvContext({ prefix: "MYAPP_" });
const configContext = createConfigContext({ schema: configSchema });

const parser = object({
  config: optional(option("-c", "--config", string())),
  host: prompt(
    bindEnv(
      bindConfig(option("--host", string()), {
        context: configContext,
        key: "host",
      }),
      { context: envContext, key: "HOST", parser: string() },
    ),
    { type: "input", message: "Host:", default: "localhost" },
  ),
  port: prompt(
    bindEnv(
      bindConfig(option("--port", integer()), {
        context: configContext,
        key: "port",
      }),
      {
        context: envContext,
        key: "PORT",
        parser: integer({ min: 1, max: 65535 }),
      },
    ),
    { type: "number", message: "Port:", default: 3000, min: 1, max: 65535 },
  ),
});

const result = await runAsync(parser, {
  contexts: [envContext, configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});
```

This preserves the priority chain:

CLI argument > environment variable > config file > interactive prompt

For more details, see the environment variable guide, config file integration guide, and Inquirer.js prompt guide.

### Config-only and env-only values with `fail()`

Some configuration values should never be exposed as CLI flags. For example, an API secret might come only from an environment variable or config file. The [`fail()`](#fail-parser) parser always fails without consuming input, so wrapping it with `bindConfig()` or `bindEnv()` forces the value to come from the external source:

```ts
import { z } from "zod";
import { bindConfig, createConfigContext } from "@optique/config";
import { object } from "@optique/core/constructs";
import { option } from "@optique/core/primitives";
import { integer, string } from "@optique/core/valueparser";
import { bindEnv, createEnvContext } from "@optique/env";
import { fail } from "@optique/core/primitives";
import { runAsync } from "@optique/run";
import { withDefault } from "@optique/core/modifiers";

const configSchema = z.object({
  timeout: z.number().optional(),
  apiSecret: z.string().optional(),
});

const envContext = createEnvContext({ prefix: "MYAPP_" });
const configContext = createConfigContext({ schema: configSchema });

const parser = object({
  config: withDefault(option("--config", string()), "config.json"),
  // Visible CLI option
  host: option("--host", string()),
  // Config-only: no CLI flag, falls back to config or default
  timeout: bindConfig(fail<number>(), {
    context: configContext,
    key: "timeout",
    default: 30,
  }),
  // Env-only: no CLI flag, falls back to env or default
  apiSecret: bindEnv(fail<string>(), {
    context: envContext,
    key: "API_SECRET",
    parser: string(),
    default: "",
  }),
});

const result = await runAsync(parser, {
  contexts: [envContext, configContext],
  contextOptions: {
    getConfigPath: (parsed) => parsed.config,
  },
});
```

Because `fail()` never succeeds on its own, `bindConfig()` and `bindEnv()` always use the external source (or fall back to the configured default). This keeps the help output clean while still allowing values to flow in from configuration files and environment variables.

# Common pitfalls

Optique's combinators compose in ways that are usually intuitive, but a handful of behaviors trip up almost everyone at least once. Most of the confusion traces back to a few core ideas:

- _Combinators describe a grammar, not a checklist._ `or()`, `object()`, and friends decide which tokens to consume based on consumption and priority, not on the order you wrote them.
- _Parsing happens in two stages._ Structural parsing (which tokens go where) runs before value parsing (turning strings into typed values).
- _“Optional” is something you add, not a default._ Most parsers are required until you wrap them.
- _Fallback values come from a resolution chain_, not just the command line. Environment variables, config files, and derived defaults all feed into it, but only when you wire them up.

This page collects the mistakes and misconceptions that follow from those ideas, with the correct mental model for each.

## `or()` is not “optional alternatives”

`or(a, b)` means _exactly one of `a` or `b` must match_, not _zero or more of them may match_. If you give no arguments at all, parsing fails because no branch matched.

```ts
import { or } from "@optique/core/constructs";
import { optional } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { parse } from "@optique/core/parser";
import { string } from "@optique/core/valueparser";
const mode = or(option("--server", string()), option("--client", string()));

// With neither option present, this FAILS: at least one branch must match.
const a = parse(mode, []);
//    a.success === false

// Wrap the whole or() to make “no selection” a valid outcome.
const b = parse(optional(mode), []);
//    b.success === true, b.value === undefined
```

Use `optional(or(...))` when absence should produce `undefined`, or `withDefault(or(...), fallback)` when it should produce a fallback value.

Two related surprises:

- _Giving two mutually exclusive flags is a conflict, not “last one wins.”_ `or(option("--mode-a"), option("--mode-b"))` rejects `--mode-a --mode-b` with a conflict error rather than silently keeping the last one.
- _A non-consuming branch can act as a fallback._ `or(constant("auto"), option("-o", string()))` succeeds on empty input (yielding `"auto"`) and still prefers the `-o` branch when it is present. This works because `constant()` succeeds without consuming any tokens. Note that annotation-backed parsers such as `bindEnv(option(...))` and positional `argument(...)` parsers are _not_ eligible as such fallback branches; give those a default through their own binding instead.

See [construct combinators](#construct-combinators) for the full semantics.

## `optional()` versus `withDefault()`

Both make a parser non-required, but they differ in a way that matters:

- `optional(p)` yields `undefined` when `p` does not match. You can tell “the user did not provide this” from “the user provided a value.”
- `withDefault(p, value)` yields `value` when `p` does not match. You cannot distinguish a supplied value from the default, because both look the same.

```ts
import { object } from "@optique/core/constructs";
import { optional, withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import type { InferValue } from "@optique/core/parser";
import { string } from "@optique/core/valueparser";
const a = object({ cwd: optional(option("--cwd", string())) });
type A = InferValue<typeof a>; // { readonly cwd: string | undefined }

const b = object({ cwd: withDefault(option("--cwd", string()), ".") });
type B = InferValue<typeof b>; // { readonly cwd: string }
```

Reach for `optional()` when the absence of a value carries meaning (for example, “fall back to the current directory only if `--cwd` was not given”). Reach for `withDefault()` when you only need a usable value. Combining the two (`withDefault(optional(...), ...)`) is redundant; drop one.

> [!NOTE] `withDefault()` resolves eagerly, during parsing. The default is _not_ guaranteed to win just because the command line omitted the option: if the wrapped parser resolves a value during completion (from `constant()`, `bindEnv()`, or `bindConfig()`), that value wins over the configured default. When a fallback must be computed lazily, depend on another parsed value, or run only inside a handler, use [_@optique/derived-defaults_](#derived-defaults) or `deferredValue()` instead.

See [modifying combinators](#modifying-combinators) for details.

## What is required by default

Newcomers often assume options are optional by nature and flags are always present-or-absent. Neither is true.

- `option()` and `argument()` that take a value are _required_ by default. Parsing fails if they are missing. Wrap them with `optional()` or `withDefault()` to make them non-required.
- `flag("--x")` is _required_: parsing fails if the flag is absent.
- `option("--x")` _without_ a value parser is a Boolean that defaults to `false` when absent and never fails on its own.

```ts
import { object } from "@optique/core/constructs";
import { flag, option } from "@optique/core/primitives";
const parser = object({
  // Absent on the command line: this is `false`, and parsing still succeeds.
  verbose: option("-v", "--verbose"),
  // Absent on the command line: parsing FAILS, because flag() is required.
  force: flag("-f", "--force"),
});
```

This also explains a common Boolean trap. `withDefault(option("--watch"), true)` can never be set to `false`, because the only way to change a value-less option is to pass it, which produces `true`. When you need an explicit override in both directions, use `negatableFlag()`, which pairs a positive and a negative name:

```ts
import { withDefault } from "@optique/core/modifiers";
import { message } from "@optique/core/message";
import { negatableFlag } from "@optique/core/primitives";
declare function detectColorSupport(): boolean;
const color = withDefault(
  negatableFlag({ positive: "--color", negative: "--no-color" }),
  () => detectColorSupport(),
  { message: message`auto` },
);
```

See [primitive parsers](#primitive-parsers).

## Parsing order is free, not positional

`object()` and `tuple()` attempt their members in _priority order_ (commands before options and arguments, and so on), independent of the order you wrote them. Declaration order affects only how options appear in help text, not how input is matched. As a result, options may appear in any order on the command line, which is what most CLIs want.

When the grammar genuinely is sequential, for example a positional argument that must come _before_ a subcommand, use `seq()`:

```ts
import { seq } from "@optique/core/constructs";
import { argument, command, constant } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
const parser = seq(argument(string({ metavar: "PATH" })), command("build", constant("build")));
```

> [!WARNING] `seq()` does not backtrack. If you place a variadic positional parser (such as `multiple(argument(...))`) before a command, it can consume the tokens the command needed before the command ever gets a chance to match. Keep the prefix fixed, or add a clear boundary between the segments.

A subtler consequence of two-stage parsing: `or()` over positional arguments cannot choose a branch based on which _value parser_ succeeds. Structural parsing decides which branch consumes the positional before any value parser runs, so in `or(argument(path()), argument(url()))` the second branch is unreachable. Combine the value parsers into one `argument()` instead, using `firstOf()` (which tries each in order, so put the more specific parser first):

```ts
import { argument } from "@optique/core/primitives";
import { firstOf, integer, string } from "@optique/core/valueparser";
// Tries integer() first; falls back to string() for everything else.
const target = argument(firstOf(integer(), string()));
```

`firstOf()` is synchronous-only and order-sensitive: a leading `string()` would shadow every later branch, because it accepts any input.

## `multiple()` never fails on its own

`multiple()` defaults to `min: 0`, so when nothing matches it returns an empty array rather than failing. You do not need to null-check the result.

The flip side surprises people: `withDefault(multiple(p), fallback)` does _not_ fall back on empty input, because `multiple()` already succeeded with `[]`. The default branch is never taken.

```ts
import { multiple, withDefault } from "@optique/core/modifiers";
import { option } from "@optique/core/primitives";
import { string } from "@optique/core/valueparser";
// No --tag given: succeeds with [], NOT with ["latest"].
const tags = withDefault(multiple(option("--tag", string())), ["latest"]);

// Require at least one occurrence so an empty input is a genuine non-match:
const required = multiple(option("--tag", string()), { min: 1 });
```

If you want “use this default when the user supplied nothing,” set `min: 1` on the inner `multiple()`, or post-process with `map(multiple(p), xs => xs.length ? xs : fallback)`.

## Synchronous versus asynchronous parsing

Asynchrony is contagious. If _any_ value parser in a parser tree is asynchronous (for example `gitBranch()` from _@optique/git_), the whole parser becomes asynchronous, and `run()` and `parse()` return a `Promise`.

- Use `runAsync()` and `parseAsync()` with asynchronous parsers.
- `runSync()` and `parseSync()` reject asynchronous parsers (a type error, and a `TypeError` at runtime); they exist for the cases where you know the parser is synchronous and want a non-`Promise` return.
- Passing `contexts` to `run()` makes it asynchronous, because `run()` selects the async two-pass path: `run(syncParser, { contexts })` returns a `Promise` even though the parser itself is synchronous. If the parser and the contexts are all synchronous, `runSync()` also accepts `contexts` (it delegates to the synchronous two-pass path) and stays synchronous.

```ts
// Asynchronous parser, or contexts via run()/runAsync():
const config = await runAsync(parser, { contexts: [envContext] });
```

See [runners and execution](#runners-and-execution).

## Fallback sources: environment, config, and derived defaults

Optique offers several ways for a value to come from somewhere other than the command line, and they are easy to conflate. They serve different purposes:

| Mechanism                                    | Package                     | What it does                                                        | Field type  |
| -------------------------------------------- | --------------------------- | ------------------------------------------------------------------- | ----------- |
| [`dependency()`](#inter-option-dependencies) | _@optique/core/dependency_  | Makes one option's _set of valid values_ depend on another's value  | plain value |
| [Derived defaults](#derived-defaults)        | _@optique/derived-defaults_ | Computes a _default value_ from values already parsed (second pass) | plain value |
| Config files                                 | _@optique/config_           | Supplies a fallback from a configuration file                       | plain value |
| Environment variables                        | _@optique/env_              | Supplies a fallback from an environment variable                    | plain value |
| Keyring                                      | _@optique/keyring_          | Async OS credential fallback                                        | plain value |
| `deferredValue()`                            | _@optique/core/modifiers_   | Defers resolution to the handler (prompt, network, conditional)     | a function  |

The single most common mistake here is forgetting to register the context:

> [!WARNING] `bindEnv()`, `bindConfig()`, and `bindDerivedDefault()` do nothing unless their context is passed to the runner through the `contexts` option. Omitting it causes the parser to fall back to a static default if one exists, or otherwise fail as a missing value. The binding itself is silent about the omission.

```ts
// Without this, bindEnv()/bindConfig()/bindDerivedDefault() are no-ops:
await runAsync(parser, { contexts: [envContext] });
//                       ^^^^^^^^^^^^^^^^^^^^^^^^ required
```

`bindKeyring()` also needs its own context registered. For an environment binding around a keyring binding, register both:

```ts
await runAsync(parser, { contexts: [envContext, keyringContext] });
```

Missing keyring registration skips the lookup. If a different context was registered and the inner parser fails, `bindKeyring()` can report the missing context instead of the usual missing-value error.

Fallback precedence depends on how source bindings are nested. For example, `bindEnv(bindConfig(...))` with a config default gives _CLI argument > environment variable > config file > static default_. Reversing the bindings lets config values override the environment. `bindKeyring()` and `bindDerivedDefault()` likewise try their source before an inner fallback, while an explicit CLI value still wins. Modifiers such as `withDefault()` try the inner parser before using their default.

For secrets, use keyring and hidden input instead of CLI options or config files. See the keyring guide for password prompts and API keys supplied by the environment or credential store.

A few more points worth knowing:

- _A derived parser needs `dependency()` before another parser can depend on it._ Write `dependency(source.deriveSync(...))` for the middle level of a chain, then call `.derive*()` on that new source. Do not flatten a framework → package manager → storage graph into unrelated one-level dependencies merely to work around field order; Optique resolves the source graph independently of object/tuple declaration order.
- _Fallback values are re-validated._ A config or environment value still passes through the inner parser's constraints. A config `port` of `80` is rejected by `option("--port", integer({ min: 1024 }))` exactly as a command-line `80` would be.
- _Prompt questions can depend on earlier values, too._ When an interactive prompt's choices should follow another option's value, derive the prompt configuration with `derivePromptConfig()` instead of duplicating the dependency logic outside the parser or presenting an unconditional list. This changes the prompt, not the inner parser's CLI constraints. Derive the inner parser as well when the CLI domain should change, and wrap it with `dependency()` only when its result must feed another consumer.
- _Prompted values are not re-validated by the inner parser._ A check that can only run after the answer arrives, such as whether a package manager is installed or whether a store suits the chosen runtime, belongs in the shared `validate` option of the prompt wrapper's third argument. It receives the value the prompt produced rather than raw command-line input, and rejecting it asks the same question again as long as attempts remain. Set `maxAttempts` to bound that loop; the last rejection then becomes the parse failure.
- _For config-only or environment-only values, wrap `fail()`, not `constant()`._ `constant()` always succeeds, so `bindConfig()` treats it as a value the user supplied and skips the file lookup entirely. `fail()` always fails, which is what lets the fallback take over.
- _Missing credentials and keyring errors are different._ A missing password allows a fallback. Locked, inaccessible, or ambiguous credential-store errors reject the parse, even under `optional()` or `withDefault()`.

## Value parser surprises

- _`integer()` accepts decimal only._ Hexadecimal (`0x10`), binary (`0b10`), octal (`0o10`), and scientific notation (`1e3`) are all rejected. For values beyond `Number.MAX_SAFE_INTEGER`, use `integer({ type: "bigint" })`.
- _Negative numbers and `--`._ A value parser handles `-5` fine when it follows its option (`--offset -5`). But a _positional_ token that begins with `-` looks like an option, so use the `--` separator to mark the end of options: `myapp -- -5`.
- _A value-taking option ends a short-option bundle._ With [attached short-option values](#attached-short-option-values), `-vp8080` means `-v -p 8080` when `-v` is a flag and `-p` takes a value. `-pv` instead gives `-p` the value `"v"`; it does not enable `-v`. The suffix is literal, so `-p=8080` supplies `"=8080"`. Declared single-dash full names take precedence over short-prefix splitting.
- _Boolean options reject `=value`._ `--verbose=true` fails for a value-less `option("--verbose")`. The `=value` form is for options that take a value.
- _`choice()` matches exactly._ It is case-sensitive and whitespace-sensitive by default; pass `{ caseInsensitive: true }` to relax case, or `{ key }` to match both input and declared string choices through a custom key. It infers a literal union type automatically, so you do _not_ need `as const`.

```ts
import { choice, integer } from "@optique/core/valueparser";
const big = integer({ type: "bigint" });
const level = choice(["debug", "info", "warn", "error"]);
//    level accepts "debug" | "info" | "warn" | "error"; no `as const` needed.
```

See [value parsers](#value-parsers).

## Type-level limits

- _Combinator arity is bounded._ `or()`, `merge()`, `concat()`, and `longestMatch()` infer precise types up to a fixed number of arguments (currently 15 for `or()`). Beyond that the compiler reports an explicit error; split the branches into nested groups so each call stays within the limit.
- _`InferValue<T>` is usually unnecessary._ TypeScript infers the result type of a parser automatically. Annotating with `InferValue<typeof parser>` everywhere tends to add noise without adding safety; reach for it only when you need to name the type explicitly.

## `run()` exits the process

The `run()` from [_@optique/run_](#runners-and-execution) is built for applications, not libraries. On a parse error, or for `--help` and `--version`, it prints output and calls `process.exit()`. It does not return a result you inspect for success.

If you need to handle the result yourself (for tests, or for embedding a parser in a larger program), use the lower-level `parse()` (or `parseSync()` / `parseAsync()`) from _@optique/core_, which return a `Result` object you can inspect for success. The mid-level `runParser()` behaves more like `run()`: it returns the parsed value directly, invokes `onHelp` / `onError` callbacks, or throws a `RunParserError` by default, rather than returning a `Result`. During testing you can also pass an `onExit` callback to `run()` to intercept the exit. _@optique/testing_ provides ready-made helpers for both routes: `captureRun()` runs `run()` with its output and exit code captured, and `parseArgs()` runs a parser without any runner behavior. See [_Testing_](#testing).

## Other sharp edges

- _Trailing arguments meant for another tool._ `multiple(argument(...))` will not capture tokens that look like options (anything starting with `-`). To forward arbitrary trailing arguments to a sub-tool, use `passThrough()`. Its default format is `"equalsOnly"`, which captures only `--opt=value`; use `{ format: "greedy" }` to capture all tokens once capture starts. Use `seq()` to require the script name before capture starts:

  ```ts
  import { seq } from "@optique/core/constructs";
  import { map } from "@optique/core/modifiers";
  import { argument, passThrough } from "@optique/core/primitives";
  import { string } from "@optique/core/valueparser";
  const parser = map(
    seq(argument(string({ metavar: "SCRIPT" })), passThrough({ format: "greedy" })),
    ([script, rest]) => ({ script, rest }),
  );
  ```

  An immediate `--` after `SCRIPT` is consumed by `seq()` as an options terminator before greedy capture starts. See the [wrapper recipe](#subcommand-specific-pass-through) for examples.

- _Descriptions are `Message` objects, not plain strings._ They go in the trailing options object, built with the `message` template tag.

  ```ts
  import { message } from "@optique/core/message";
  import { option } from "@optique/core/primitives";
  import { string } from "@optique/core/valueparser";
  const host = option("--host", string(), {
    description: message`The server host name.`,
  });
  ```

- _`map()` must not mutate its input._ During deferred resolution, object and array values can be shared placeholder references, so an in-place mutation corrupts later parses. Always return a new value.

- _Built-in `--help`, `--version`, and `completion` are intercepted only when your parser leaves those tokens unconsumed._ If your own grammar accepts the same token (for example a positional that happens to be `help`), your parse result wins and the runner does not intercept it. A greedy `passThrough()` can also consume `--help`, even if another required field is missing. Putting it last in an `object()` does not prevent this. Use `seq()` to require a program name before forwarding tokens, so that `--help` before the name shows built-in help and `--help` after the name is forwarded. See the [wrapper recipe](#subcommand-specific-pass-through).

- _Command discovery is a runtime feature._ `runProgram({ dir })` from [_@optique/discover_](#command-discovery) imports command modules dynamically at startup, so bundlers cannot see them. If you rely on tree shaking, static bundling, or single-file executables, pass the command modules explicitly instead.
