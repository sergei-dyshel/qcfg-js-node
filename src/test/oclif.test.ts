/**
 * @file Test my custom additions to Oclif
 */

import { assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import {
  Args,
  argsInput,
  BaseCommand,
  Flags,
  flagsInput,
  OclifRestArgsRequired,
  restArgs,
  type CommandArgs,
  type CommandError,
  type CommandFlags,
} from "../lib/oclif";

abstract class TestCommand<T extends typeof BaseCommand> extends BaseCommand {
  declare protected flags: CommandFlags<T>;
  declare protected args: CommandArgs<T>;
  static override baseFlags = {} as const;

  override run() {
    return Promise.resolve({ args: this.args, flags: this.flags, argv: this.argv });
  }

  protected override async catch(err: CommandError) {
    throw err;
    return Promise.resolve();
  }
}

class CountTestCommand extends TestCommand<typeof CountTestCommand> {
  static override flags = flagsInput({
    str: Flags.string({ char: "s" }),
    count: Flags.count({ char: "c" }),
  });

  static override args = argsInput({
    arg: Args.string(),
  });
}

class MultiArgTestCommand extends TestCommand<typeof MultiArgTestCommand> {
  static override strict = false;
  static override args = argsInput({
    arg: Args.string(),
  });
  static override flags = flagsInput({
    flag: Flags.boolean({ char: "f" }),
  });
}

void suite("oclif", () => {
  void test("multi arg", async () => {
    let result = await MultiArgTestCommand.run(["-f", "foo", "bar"], import.meta.filename);
    assertDeepEqual(result.argv, ["foo", "bar"]);

    result = await MultiArgTestCommand.run(["-f", "--", "-f", "bar"], import.meta.filename);
    assertDeepEqual(result.argv, ["-f", "bar"]);
  });

  void test("count flag", async () => {
    let result = await CountTestCommand.run(["-ccsfoo"], import.meta.filename);
    assertDeepEqual(result.flags, { str: "foo", count: 2 });

    result = await CountTestCommand.run(["-c", "-c", "--count", "-cc"], import.meta.filename);
    assertDeepEqual(result.flags.count, 5);

    result = await CountTestCommand.run(["-c", "--", "-c"], import.meta.filename);
    assertDeepEqual(result.args.arg, "-c");
    assertDeepEqual(result.flags.count, 1);
  });

  void suite("rest args", () => {
    class RestArgsTestCommand extends TestCommand<typeof RestArgsTestCommand> {
      static override args = restArgs();
      static override flags = flagsInput({
        str: Flags.string({ char: "s" }),
        count: Flags.count({ char: "c" }),
      });
    }

    void test("no self-flags, only rest args", async () => {
      const result = await RestArgsTestCommand.run(["foo", "-a"], import.meta.filename);
      assertDeepEqual(result.argv, ["foo", "-a"]);
      assertDeepEqual(result.flags.count, undefined);
    });

    void test("bool flag and rest args", async () => {
      const result = await RestArgsTestCommand.run(["-c", "foo", "-c"], import.meta.filename);
      assertDeepEqual(result.argv, ["foo", "-c"]);
      assertDeepEqual(result.flags.count, 1);
    });

    void test("string flag and rest args", async () => {
      const result = await RestArgsTestCommand.run(["-s", "foo", "bar"], import.meta.filename);
      assertDeepEqual(result.argv, ["bar"]);
      assertDeepEqual(result.flags.str, "foo");
    });

    void test("start with --, only rest args", async () => {
      const result = await RestArgsTestCommand.run(["--", "-s", "foo"], import.meta.filename);
      assertDeepEqual(result.argv, ["-s", "foo"]);
      assertDeepEqual(result.flags.str, undefined);
    });

    void test("flag as rest arg after --", async () => {
      const result = await RestArgsTestCommand.run(["-s", "foo", "--", "-a"], import.meta.filename);
      assertDeepEqual(result.argv, ["-a"]);
      assertDeepEqual(result.flags.str, "foo");
    });

    void test("no flags or rest args", async () => {
      const result = await RestArgsTestCommand.run([], import.meta.filename);
      assertDeepEqual(result.flags.str, undefined);
      assertDeepEqual(result.argv, []);
    });

    void test("noexistent flag", async () => {
      await assertRejects(async () => {
        await RestArgsTestCommand.run(["-s", "foo", "-a"], import.meta.filename);
      }, /Nonexistent flag/);
    });

    void test("no value for flag before --", async () => {
      await assertRejects(async () => {
        await RestArgsTestCommand.run(["-s", "--"], import.meta.filename);
      }, /expects a value/);
    });
  });

  void suite("required rest args", () => {
    class RequiredRestArgsTestCommand extends TestCommand<typeof RequiredRestArgsTestCommand> {
      static override args = restArgs({
        required: true,
      });
      static override flags = flagsInput({
        str: Flags.string({ char: "s" }),
        count: Flags.count({ char: "c" }),
      });
    }

    void test("empty argv - missing required rest args error", async () => {
      await assertRejects(async () => {
        await RequiredRestArgsTestCommand.run([], import.meta.filename);
      }, OclifRestArgsRequired);
    });

    void test("just -- - missing required rest args error", async () => {
      await assertRejects(async () => {
        await RequiredRestArgsTestCommand.run([], import.meta.filename);
      }, OclifRestArgsRequired);
    });
  });

  void suite("required arg and rest args", () => {
    class ArgAndRestArgsTestCommand extends TestCommand<typeof ArgAndRestArgsTestCommand> {
      static override args = argsInput({
        argument: Args.string({ required: true }),
        ...restArgs(),
      });
      static override flags = flagsInput({
        str: Flags.string({ char: "s" }),
        count: Flags.count({ char: "c" }),
      });
    }

    void test("empty argv - missing required arg error", async () => {
      await assertRejects(
        async () => ArgAndRestArgsTestCommand.run([], import.meta.filename),
        /Missing 1 required arg.*argument/s,
      );
    });

    void test("-- and rest args", async () => {
      await assertRejects(
        async () => ArgAndRestArgsTestCommand.run(["--", "bar"], import.meta.filename),
        /Missing 1 required arg.*argument/s,
      );
    });

    void test("only arg given", async () => {
      const result = await ArgAndRestArgsTestCommand.run(["foo"], import.meta.filename);
      assertDeepEqual(result.args.argument, "foo");
      assertDeepEqual(result.argv, []);
    });

    void test("arg and rest args given", async () => {
      const result = await ArgAndRestArgsTestCommand.run(["foo", "bar"], import.meta.filename);
      assertDeepEqual(result.args.argument, "foo");
      assertDeepEqual(result.argv, ["bar"]);
    });

    void test("arg, --, and rest args given", async () => {
      const result = await ArgAndRestArgsTestCommand.run(
        ["foo", "--", "bar"],
        import.meta.filename,
      );
      assertDeepEqual(result.args.argument, "foo");
      assertDeepEqual(result.argv, ["bar"]);
    });

    void test("arg and --", async () => {
      const result = await ArgAndRestArgsTestCommand.run(["foo", "--"], import.meta.filename);
      assertDeepEqual(result.args.argument, "foo");
      assertDeepEqual(result.argv, []);
    });
  });
});
