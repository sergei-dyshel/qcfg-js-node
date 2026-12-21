/**
 * @file Hierarchical configuration framework
 *
 *   Inspired by Visual Stuio Code configuraion.
 *
 *   Features:
 *
 *   - Combine confiruation from multiple sources (providres).
 *   - Type-safe hierachical configuration object, based on Zod schemas.
 *   - Can be used for multiple independent application components, each one definig access to its own
 *       config properties.
 *   - Generates JSON schema.
 *
 *   Usage:
 *
 *   - At single entrypoint to your application define sources using {@link setConfigProvider}.
 *   - At each component:
 *
 *       - Define spec using {@link section} and {@link property}.
 *       - Create configuration object using {@link getConfig}.
 *       - Access the object for configuration.
 */

import { jsoncParser } from "@sergei-dyshel/typescript";
import { normalizeArray } from "@sergei-dyshel/typescript/array";
import { assertNotNull, LoggableError } from "@sergei-dyshel/typescript/error";
import { mapValues } from "@sergei-dyshel/typescript/object";
import { extendsType, type WithRequired } from "@sergei-dyshel/typescript/types";
import { yamlParse } from "@sergei-dyshel/typescript/yaml";
import { zod, zodToJsonSchema } from "@sergei-dyshel/typescript/zod";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { exists, isDirectory } from "./filesystem";
import { ModuleLogger } from "./logging";

const logger = new ModuleLogger({ name: "config-file" });

/**
 * Configuration property specification
 */
export interface Property<S extends zod.ZodTypeAny = zod.ZodTypeAny> {
  /**
   * Zod schema for value.
   *
   * No need to use `optional()` or `describe()` or `default()`, these are automatically implied
   * depending on the rest of the fields.
   */
  schema: S;

  /**
   * Property description
   *
   * Can be used as hint in JSON schema.
   */
  description?: string;

  /**
   * Default value if no source can provide a value.
   */
  default?: zod.infer<S>;

  /**
   * Merge behaviour when multiple sources provide a value;
   *
   * BUG: not implemented, {@link getValue} uses the value of the first source that has the key.
   */
  merge?: boolean;
}

/**
 * Configuration section containing properties and nested sections
 */
export interface Section {
  [key: string]: Property | Section;
}

/**
 * Helper to define a property in a type-safe way.
 */
export const property = extendsType<Property>();

/**
 * Helper to define a section in a type-safe way.
 */
export const section = extendsType<Section>();

/**
 * Infers the TypeScript type for configuration object corresponding to a section or property.
 */
export type ConfigType<T extends Property | Section> =
  T extends Property<infer S>
    ? T extends WithRequired<T, "default">
      ? zod.infer<S>
      : zod.infer<S> | undefined
    : T extends Section
      ? SectionType<T>
      : never;

type SectionType<S extends Section> = {
  [K in keyof S]: ConfigType<S[K]>;
};

/**
 * Error thrown when configuration operations fail
 */
export class ConfigError extends LoggableError {}

/**
 * Configuration source.
 */
export interface ConfigProvider {
  /**
   * Get configuration values for a given path
   *
   * @param key - Configuration path as array of keys
   * @param cwd - Optional current working directory
   * @returns Array of configuration values
   */
  getValues: (key: string, cwd?: string) => any[];
}

/**
 * Configuration provider that reads an object keyed by dotted property paths, e.g. `{ "a.b": 1 }`.
 */
export class ConfigData implements ConfigProvider {
  constructor(private readonly data: any) {}

  getValues(key: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-member-access
    if (Object.hasOwn(this.data, key)) return [this.data[key]];
    return [];
  }
}

/**
 * Configuration provider that combines multiple providers
 */
class MultiConfig implements ConfigProvider {
  constructor(private readonly providers: ConfigProvider[]) {}

  getValues(key: string, cwd?: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.providers.flatMap((provider) => provider.getValues(key, cwd));
  }
}

/**
 * Concatenate multiple providers.
 *
 * Each config key will be searched in given providers in the same order as given.
 */
export function configMulti(providers: ConfigProvider[]) {
  if (providers.length === 1) return providers[0];
  return new MultiConfig(providers);
}

/**
 * Set the global configuration provider
 */
export function setConfigProvider(...providers: ConfigProvider[]) {
  globalProvider = configMulti(providers);
}

/**
 * Prepend given providers to current provider
 */
export function prependConfigProvider(...providers: ConfigProvider[]) {
  globalProvider = configMulti([...providers, ...(globalProvider ? [globalProvider] : [])]);
}

/**
 * Check if config provider was already set
 *
 * Usefull for defining functions that can be called multiple times but only set config once.
 */
export function isConfigProviderSet() {
  return globalProvider !== undefined;
}

/**
 * Load configuration from a file (JSON or YAML)
 */
export async function configFile(file: string) {
  try {
    const text = await readFile(file, "utf8");
    if (file.endsWith(".yaml") || file.endsWith(".yml"))
      return new ConfigData(await yamlParse(text));
    if (file.endsWith(".json")) return new ConfigData(await jsoncParser.parse(text));
  } catch (err) {
    throw new ConfigError(`Could not read config file "${file}`, { cause: err });
  }
  throw new ConfigError(`Unsupported user config file format: ${file}`);
}

/**
 * Load configuration from file paths or directories
 */
export async function configPath(
  /** Array of config paths (files/directories) or PATH-like string of semicolon-separate paths */
  path?: string | string[],
  options?: {
    /**
     * In case of directory in `path`, try locating any of these filenames inside
     *
     * Every existing file is added, and a setting is looked up in them in the order of this list.
     */
    filenames?: string[];

    /** Log non-fatal errors */
    verbose?: boolean;
  },
) {
  const paths =
    typeof path === "string" ? path.split(":").map((p) => p.trim()) : normalizeArray(path);

  const files: ConfigProvider[] = [];

  for (const path of paths) {
    try {
      if (await isDirectory(path)) {
        const filenames = normalizeArray(options?.filenames);
        if (filenames.length === 0) throw new ConfigError("No default filenames configured");
        for (const filename of filenames) {
          const filePath = join(path, filename);
          if (await exists(filePath)) {
            files.push(await configFile(filePath));
          }
        }
      } else files.push(await configFile(path));
    } catch (err) {
      if (options?.verbose) logger.debug(`Could not load config from "${path}": ${String(err)}`);
    }
  }

  return configMulti(files);
}

/**
 * Create a configuration object from a section specification
 */
export function getConfig<S extends Section>(sectionSpec: S) {
  return buildObject(sectionSpec) as ConfigType<S>;
}

/**
 * Generate JSON schema for configuration file.
 *
 * A schema that recurs within a property, or that a property uses more than once, is emitted as a
 * `$ref` resolved from the root of the file through the property's entry.
 */
export function generateConfigJsonSchema(sectionSpec: Section) {
  const properties = extractProperties(sectionSpec);
  return {
    $schema: "http://json-schema.org/draft-07/schema#",
    type: "object",
    properties: mapValues(properties, (key, property) => ({
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      ...zodToJsonSchema(property.schema, {
        target: "jsonSchema7",
        /**
         * The key is escaped as a JSON pointer token, in which `~` and `/` are special.
         *
         * DEP: zod-to-json-schema does not escape the names of nested properties in a `$ref`, and
         * points a schema repeated in nested intersections (`a.and(b).and(a)`) at a path that it
         * then flattens away, so either produces a `$ref` that resolves to nothing.
         */
        basePath: ["#", "properties", key.replaceAll("~", "~0").replaceAll("/", "~1")],
      }),
      description: property.description,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      default: property.default,
      // remove $schema added by zod-to-json-schema
      $schema: undefined,
    })),
  };
}

export function generateCurrentConfig(sectionSpec: Section) {
  const result: any = {};
  for (const [key, property] of Object.entries(extractProperties(sectionSpec))) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    result[key] = getValue(key, property);
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return result;
}

function extractProperties(sectionSpec: Section, path = ""): Record<string, Property> {
  let result: Record<string, Property> = {};
  for (const [key, value] of Object.entries(sectionSpec)) {
    if (isProperty(value)) {
      result[path + key] = value;
    } else {
      result = { ...result, ...extractProperties(value, path + key + ".") };
    }
  }
  return result;
}

function buildObject(sectionSpec: Section, path: readonly string[] = []) {
  const result: any = {};
  for (const [name, spec] of Object.entries(sectionSpec)) {
    if (isProperty(spec)) {
      Object.defineProperty(result, name, {
        get: () => {
          const fullPath = [...path, name];
          const key = fullPath.join(".");
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return getValue(key, spec);
        },
      });
    } else {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
      result[name] = buildObject(spec, [...path, name]);
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return result;
}

function getProvider(): ConfigProvider {
  assertNotNull(globalProvider, "Config provider not set");
  return globalProvider;
}

function getValue(key: string, property: Property) {
  const values = getProvider().getValues(key);
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  if (values.length === 0) return property.default;
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const value = values[0];
  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return property.schema.parse(value);
  } catch (err) {
    throw new ConfigError(`Could not parse config value for ${key}`, {
      cause: err,
    });
  }
}

function isProperty(spec: Property | Section): spec is Property {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
  const schema = (spec as any).schema;
  return schema instanceof zod.ZodType; // base class for all zod types
}

let globalProvider: ConfigProvider | undefined;
