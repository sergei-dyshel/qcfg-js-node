import { Ajv } from "@sergei-dyshel/typescript/ajv";
import { assert, assertDeepEqual, assertThrows } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { AssertTrue, Equals } from "@sergei-dyshel/typescript/types";
import { zod } from "@sergei-dyshel/typescript/zod";
import {
  InvalidTemplateNameError,
  resolveConfig,
  ResolveConfigError,
  type ResolveOptions,
  type Rule,
  type Template,
  TemplateInheritanceCycleError,
} from "../lib/cascading-config/core";
import {
  type BoolMatch,
  matchBool,
  matchName,
  type NameMatch,
} from "../lib/cascading-config/match";
import {
  boolMatchSchema,
  nameMatchSchema,
  ruleSchema,
  templateSchema,
} from "../lib/cascading-config/schema";
import { generateConfigJsonSchema, property, section } from "../lib/config";

/** Configuration resolved by the tests of {@link resolveConfig}. */
interface Config {
  name?: string;
  tags?: string[];
  limits?: { min?: number; max?: number };
}

// `resolve` passes its arrays of rules and templates without type arguments
void 0 as AssertTrue<Equals<ReturnType<typeof resolve>, Config>>;

const configSchema = zod.object({
  name: zod.string().optional(),
  tags: zod.array(zod.string()).optional(),
});
const boolNameSchema = boolMatchSchema(nameMatchSchema);
const testRuleSchema = ruleSchema(boolNameSchema, configSchema);
const testTemplateSchema = templateSchema(configSchema);

// REIVEW: comment?
void 0 as AssertTrue<Equals<zod.infer<typeof boolNameSchema>, BoolMatch<NameMatch>>>;
void 0 as AssertTrue<
  Equals<
    zod.infer<typeof testRuleSchema>,
    Rule<BoolMatch<NameMatch>, zod.infer<typeof configSchema>>
  >
>;

void suite("cascading-config", () => {
  void suite("resolveConfig", () => {
    void test("no matching rule gives an empty configuration", () => {
      assertDeepEqual(resolve([{ match: "y", name: "a" }]), {});
    });

    void test("matching rules cascade", () => {
      assertDeepEqual(
        resolve([
          { match: "x", name: "a", limits: { min: 1 } },
          { match: "y", name: "b" },
          { match: "x", name: "c", limits: { max: 2 } },
        ]),
        { name: "c", limits: { min: 1, max: 2 } },
      );
    });

    void test("a rule with stop ends the resolution", () => {
      assertDeepEqual(
        resolve([
          { match: "x", name: "a", stop: true },
          { match: "x", name: "b" },
        ]),
        { name: "a" },
      );
    });

    void test("templates apply in order, under the rule's own configuration", () => {
      const templates = {
        first: { name: "first", tags: ["first"] },
        second: { name: "second", limits: { min: 1 } },
      };
      assertDeepEqual(
        resolve([{ match: "x", templates: ["first", "second"], limits: { max: 2 } }], templates),
        { name: "second", tags: ["first"], limits: { min: 1, max: 2 } },
      );
      assertDeepEqual(resolve([{ match: "x", templates: "first", name: "rule" }], templates), {
        name: "rule",
        tags: ["first"],
      });
    });

    void test("inherited templates apply first, in order", () => {
      const templates = {
        base: { name: "base", tags: ["base"], limits: { min: 1 } },
        middle: { inherits: "base", name: "middle" },
        other: { limits: { min: 2 } },
        top: { inherits: ["middle", "other"], limits: { max: 3 } },
      };
      assertDeepEqual(resolve([{ match: "x", templates: "top" }], templates), {
        name: "middle",
        tags: ["base"],
        limits: { min: 2, max: 3 },
      });
    });

    void test("every reserved key is stripped from rules and templates", () => {
      // structurally typed, so that each carries the reserved keys of the other kind
      const rule = { match: "x", templates: "t", inherits: "t", name: "rule" };
      const template = { inherits: [], match: "y", templates: "u", stop: true, tags: ["t"] };
      assertDeepEqual(resolve([rule], { t: template }), { name: "rule", tags: ["t"] });
    });

    void test("merge options apply to every merge", () => {
      const templates = {
        parent: { tags: ["parent"] },
        child: { inherits: "parent", tags: ["child"] },
      };
      const rules: Rule<string, Config>[] = [
        { match: "x", templates: "child", tags: ["first"] },
        { match: "x", tags: ["second"] },
      ];
      assertDeepEqual(resolve(rules, templates, { mergeOptions: { concatenateArrays: true } }), {
        tags: ["parent", "child", "first", "second"],
      });
      assertDeepEqual(templates.parent.tags, ["parent"]);
      assertDeepEqual(templates.child.tags, ["child"]);
      assertDeepEqual(resolve(rules, templates), { tags: ["second"] });
    });

    void test("onMatch is called for each rule that applies", () => {
      const calls: [number, string | undefined][] = [];
      resolve(
        [
          { match: "x", name: "a" },
          { match: "y", name: "b" },
          { match: "x", name: "c", stop: true },
          { match: "x", name: "d" },
        ],
        {},
        {
          onMatch: (rule, index) => {
            calls.push([index, rule.name]);
          },
        },
      );
      assertDeepEqual(calls, [
        [0, "a"],
        [2, "c"],
      ]);
    });

    void test("a template that no matching rule applies is not resolved", () => {
      assertDeepEqual(
        resolve(
          [
            { match: "y", templates: "missing" },
            { match: "x", name: "a" },
          ],
          { broken: { inherits: "missing" } },
        ),
        { name: "a" },
      );
    });

    void test("an undefined template fails", () => {
      assertThrows(
        () => resolve([{ match: "x", templates: "missing" }]),
        isError(InvalidTemplateNameError, 'Template "missing" of rule at index 0 is not defined'),
      );
      assertThrows(
        () => resolve([{ match: "x", templates: "child" }], { child: { inherits: "missing" } }),
        isError(InvalidTemplateNameError, 'Template "missing" of template "child" is not defined'),
      );
      assertThrows(
        () => resolve([{ match: "x", templates: "toString" }]),
        isError(InvalidTemplateNameError, 'Template "toString" of rule at index 0 is not defined'),
      );
    });

    void test("an inheritance cycle fails", () => {
      assertThrows(
        () =>
          resolve([{ match: "x", templates: "a" }], {
            a: { inherits: "b" },
            b: { inherits: ["c", "a"] },
            c: {},
          }),
        isError(TemplateInheritanceCycleError, "Template inheritance cycle: a -> b -> a"),
      );
      assertThrows(
        () => resolve([{ match: "x", templates: "a" }], { a: { inherits: "a" } }),
        isError(TemplateInheritanceCycleError, "Template inheritance cycle: a -> a"),
      );
    });

    void test("a configuration type is checked against the reserved keys", () => {
      /** Union configuration type whose second member declares a reserved key. */
      type UnionConfig = { name?: string } | { inherits?: string };
      // @ts-expect-error a configuration type that declares a reserved key
      resolveConfig([] as Rule<string, { match?: string }>[], {}, () => true);
      // @ts-expect-error a member of a union configuration type that declares a reserved key
      resolveConfig([] as Rule<string, UnionConfig>[], {}, () => true);
      // @ts-expect-error a configuration type with a required property
      resolveConfig([] as Rule<string, { name: string }>[], {}, () => true);
      // @ts-expect-error a configuration shape that declares a reserved key
      ruleSchema(zod.string(), zod.object({ match: zod.string() }));
    });
  });

  void suite("matchName", () => {
    void test("exact name", () => {
      assert(matchName("team/dev", "team/dev"), "exact name does not match");
      assert(!matchName("team/dev", "team"), "part of the name matches");
    });

    void test("glob pattern", () => {
      assert(matchName("team/dev", { pattern: "team/*" }), "pattern does not match");
      assert(!matchName("team/dev", { pattern: "team*" }), "`*` matches `/`");
      assert(matchName("teams", { pattern: "team*" }), "pattern does not match");
    });

    void test("regular expression matches the whole name", () => {
      assert(matchName("team/dev", { regex: "team/.*" }), "regex does not match");
      assert(!matchName("team/dev", { regex: "team" }), "regex matches part of the name");
      assert(matchName("dev", { regex: "dev|prod" }), "regex does not match");
      assert(!matchName("devx", { regex: "dev|prod" }), "regex alternative matches a prefix");
    });
  });

  void suite("matchBool", () => {
    const holds = (leaf: string) => leaf === "yes";

    void test("combinators", () => {
      assert(matchBool("yes", holds), "leaf");
      assert(matchBool({ and: ["yes", "yes"] }, holds), "and");
      assert(!matchBool({ and: ["yes", "no"] }, holds), "and with a failing operand");
      assert(matchBool({ or: ["no", "yes"] }, holds), "or");
      assert(!matchBool({ or: ["no", "no"] }, holds), "or without a holding operand");
      assert(matchBool({ not: "no" }, holds), "not");
      assert(
        matchBool({ and: [{ or: ["no", { not: "no" }] }, { not: { and: ["yes", "no"] } }] }, holds),
        "nested",
      );
    });

    void test("empty and holds, empty or does not", () => {
      assert(matchBool({ and: [] }, holds), "empty and");
      assert(!matchBool({ or: [] }, holds), "empty or");
    });

    void test("an object condition is a leaf", () => {
      const matches = (condition: NameMatch) => matchName("team/dev", condition);
      assert(matchBool({ pattern: "team/*" }, matches), "object leaf");
      assert(matchBool({ not: { regex: "team" } }, matches), "object leaf under not");
    });
  });

  void suite("schemas", () => {
    void test("nameMatchSchema", () => {
      for (const condition of ["a", { pattern: "a*" }, { regex: "a.*" }])
        assertDeepEqual(nameMatchSchema.parse(condition), condition);
      assert(!nameMatchSchema.safeParse({ pattern: "a", regex: "b" }).success, "two forms");
      assert(!nameMatchSchema.safeParse({ patern: "a" }).success, "misspelled form");
    });

    void test("boolMatchSchema", () => {
      const condition = { and: [{ not: { pattern: "a*" } }, { or: ["b", { regex: "c" }] }] };
      assertDeepEqual(boolNameSchema.parse(condition), condition);
      assert(!boolNameSchema.safeParse({ and: [{ patern: "a" }] }).success, "misspelled leaf");
      assert(!boolNameSchema.safeParse({ and: [], or: [] }).success, "two combinators");
    });

    void test("ruleSchema and templateSchema", () => {
      const rule = { match: { not: "a" }, templates: ["t"], stop: true, name: "n" };
      assertDeepEqual(testRuleSchema.parse(rule), rule);
      assert(!testRuleSchema.safeParse({ match: "a", nmae: "n" }).success, "misspelled property");
      assert(!testRuleSchema.safeParse({ name: "n" }).success, "rule without match");
      const template = { inherits: "t", tags: ["a"] };
      assertDeepEqual(testTemplateSchema.parse(template), template);
      assert(!testTemplateSchema.safeParse({ match: "a" }).success, "template with match");
    });

    void test("parsed rules and templates resolve", () => {
      const rules = zod.array(testRuleSchema).parse([
        { match: { pattern: "team/*" }, templates: "tagged" },
        { match: { not: "team/dev" }, name: "not dev" },
      ]);
      const templates = zod.record(testTemplateSchema).parse({ tagged: { tags: ["team"] } });
      const result = resolveConfig(rules, templates, (condition) =>
        matchBool(condition, (name) => matchName("team/dev", name)),
      );
      void 0 as AssertTrue<Equals<typeof result, zod.infer<typeof configSchema>>>;
      assertDeepEqual(result, { tags: ["team"] });
    });

    void test("generated JSON schema refers to the recursive condition", () => {
      const spec = section({
        test: section({ rules: property({ schema: zod.array(testRuleSchema), default: [] }) }),
      });
      const jsonSchema = generateConfigJsonSchema(spec);
      assert(
        JSON.stringify(jsonSchema).includes(
          '{"$ref":"#/properties/test.rules/items/properties/match"}',
        ),
        "no reference to the condition",
        jsonSchema,
      );
      const validate = new Ajv().compile(jsonSchema);
      const condition = { and: [{ not: { or: ["a", { pattern: "b*" }] } }] };
      assert(
        validate({ "test.rules": [{ match: condition, name: "n" }] }),
        "valid rule rejected",
        validate.errors,
      );
      assert(
        !validate({ "test.rules": [{ match: { and: [{ not: { patern: "b*" } }] } }] }),
        "invalid nested condition accepted",
      );
    });
  });
});

// PRIVATE

/** Resolve the rules for the entity `x`: a rule applies when its condition is `x`. */
function resolve(
  rules: Rule<string, Config>[],
  templates: Record<string, Template<Config>> = {},
  options?: ResolveOptions<string, Config>,
) {
  return resolveConfig(rules, templates, (condition) => condition === "x", options);
}

/**
 * Make a predicate that a thrown error has the class, the base class and the message.
 */
function isError(cls: new (...args: any[]) => Error, message: string) {
  return (err: unknown) =>
    err instanceof cls && err instanceof ResolveConfigError && err.message === message;
}
