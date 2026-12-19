import { Ajv } from "@sergei-dyshel/typescript/ajv";
import { normalizeArray } from "@sergei-dyshel/typescript/array";
import { assert, assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { Arrayable, AssertTrue, Awaitable, Equals } from "@sergei-dyshel/typescript/types";
import { zod } from "@sergei-dyshel/typescript/zod";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path/posix";
import {
  ConfigData,
  configPath,
  type ConfigType,
  generateConfigJsonSchema,
  getConfig,
  property,
  section,
  type Section,
  setConfigProvider,
} from "../lib/config";
import { LogLevel } from "../lib/logging";
import { testConfigureLogging, testInDir } from "../lib/testing";

testConfigureLogging({ level: LogLevel.DEBUG });

const ajv = new Ajv();

async function testConfig<S extends Section>(
  spec: S,
  datas: Arrayable<any>,
  fn: (_: ConfigType<S>) => Awaitable<void>,
) {
  const jsonSchema = generateConfigJsonSchema(spec);
  const validate = ajv.compile(jsonSchema);
  setConfigProvider(
    ...normalizeArray(datas).map((data) => {
      assert(validate(data), "Config data does not match JSON schema", data, jsonSchema);
      return new ConfigData(data);
    }),
  );
  return fn(getConfig(spec));
}

const singlePropertySpec = section({
  test: section({
    property1: property({
      schema: zod.number(),
    }),
  }),
});

void 0 as AssertTrue<
  Equals<ConfigType<typeof singlePropertySpec>["test"]["property1"], number | undefined>
>;

const singlePropertySpecWithDefault = section({
  test: section({
    property1: property({
      schema: zod.number(),
      default: 5,
    }),
  }),
});

void 0 as AssertTrue<
  Equals<ConfigType<typeof singlePropertySpecWithDefault>["test"]["property1"], number>
>;

void suite("config", () => {
  void test("singleProperty", () =>
    testConfig(
      /* spec */
      singlePropertySpec,
      /* data */
      {
        "test.property1": 5,
      },
      /* fn */
      (config) => {
        assertDeepEqual(config.test.property1, 5);
      },
    ));

  void test("multipleFiles", () =>
    testConfig(
      singlePropertySpec,
      // data
      [
        {
          // empty
        },
        {
          "test.property1": 5,
        },
      ],
      (config) => {
        assertDeepEqual(config.test.property1, 5);
      },
    ));

  void test("singlePropertyWithDefault", () =>
    testConfig(
      /* spec */
      singlePropertySpecWithDefault,
      /* data */
      {
        // empty data
      },
      /* fn */
      (config) => {
        assertDeepEqual(config.test.property1, 5);
      },
    ));

  void test("nestedSections", () =>
    testConfig(
      // spec
      {
        section: {
          subSection: {
            prop: property({ schema: zod.string() }),
          },
        },
      },
      // data
      {
        "section.subSection.prop": "hello",
      },
      // fn
      (config) => {
        assertDeepEqual(config.section.subSection.prop, "hello");
      },
    ));

  void test("valueParsingError", () => {
    setConfigProvider(
      new ConfigData({
        "test.property1": false, // wrong value type
      }),
    );
    const config = getConfig(singlePropertySpec);
    assertThrows(() => {
      // eslint-disable-next-line @typescript-eslint/no-meaningless-void-operator -- the read runs the getter that throws, and a bare read fails no-unused-expressions
      void config.test.property1;
    }, "Could not parse config value");
  });

  void test("arrayProperty", () =>
    testConfig(
      // spec
      section({
        test: property({
          schema: zod.array(
            zod.object({
              field1: zod.string(),
              field2: zod.number(),
            }),
          ),
        }),
      }),
      // data
      {
        test: [
          {
            field1: "hello",
            field2: 5,
          },
        ],
      },
      // fn
      (config) => {
        assertDeepEqual(config.test, [
          {
            field1: "hello",
            field2: 5,
          },
        ]);
      },
    ));

  void test(
    "configPath",
    testInDir(async () => {
      const DIR = "configDir";
      const FILE = "config.json";
      await mkdir(DIR);
      await writeFile(
        join(DIR, FILE),
        JSON.stringify({
          "test.property1": 5,
        }),
      );
      setConfigProvider(
        await configPath([join(process.cwd(), FILE), process.cwd(), DIR], {
          filenames: [FILE],
          verbose: true,
        }),
      );
      const config = getConfig(singlePropertySpec);
      assertDeepEqual(config.test.property1, 5);
    }),
  );
});
