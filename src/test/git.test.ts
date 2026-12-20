import { gitShortHash } from "@sergei-dyshel/typescript";
import { addToDate } from "@sergei-dyshel/typescript/datetime";
import { assert, assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { omit } from "@sergei-dyshel/typescript/object";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { Git } from "../lib/git";
import { ModuleLogger } from "../lib/logging";
import { pathJoin } from "../lib/path";
import { Subprocess } from "../lib/subprocess-ns";
import {
  TEST_GIT_USER_EMAIL,
  TEST_GIT_USER_NAME,
  testConfigureGit,
  testConfigureLogging,
  testInDir,
} from "../lib/testing";

const DEFAULT_BRANCH = "master";
const logger = new ModuleLogger();

testConfigureLogging();
testConfigureGit();

function gitTest(fn: (git: Git.Instance) => Awaitable<void>) {
  return testInDir(async () => {
    const options: Git.RunOptions = { run: { log: { logger, shouldLog: true } } };
    const git = new Git.Instance(options);
    await git.init({ initialBranch: DEFAULT_BRANCH });
    return fn(git);
  });
}

async function commitFile(git: Git.Instance, filename: string, content: string, message: string) {
  await writeFile(filename, content);
  assertDeepEqual(await git.status(), [`?? ${filename}`]);
  assertDeepEqual(await git.lsFiles(undefined, { others: true }), [filename]);
  await git.add(filename);
  assertDeepEqual(await git.status(), [`A  ${filename}`]);
  await git.commit({ message });
  assertDeepEqual(await git.status(), []);
}

void suite("git", () => {
  void test(
    "isGitRoot",
    gitTest(async (git) => {
      assert(await git.isRepoRoot());
    }),
  );

  void test(
    "add and check remote",
    gitTest(async (git) => {
      const uriStr = "git@github.com:sergei-dyshel/git-test.git";
      await git.remoteAdd("origin", uriStr);
      const remotes = await git.remoteList();
      assertDeepEqual(remotes["origin"].fetch?.toString(), uriStr);
      assertDeepEqual(remotes["origin"].push?.toString(), uriStr);
      assertDeepEqual(await git.getConfigRemote("origin", "url"), uriStr);
    }),
  );

  void test(
    "add and commit files, verify log",
    gitTest(async (git) => {
      await commitFile(git, "test.txt", "test", "test\n\nbody");
      assertDeepEqual(await git.status(), []);
      const logEntries = await git.logParse();
      const hash = await git.revParseHead();
      assertDeepEqual(
        logEntries.map((l) => omit(l, "authorDate", "committerDate")),
        [
          {
            hash,
            subject: "test",
            body: "body\n",
            authorName: TEST_GIT_USER_NAME,
            authorEmail: TEST_GIT_USER_EMAIL,
            committerName: TEST_GIT_USER_NAME,
            committerEmail: TEST_GIT_USER_EMAIL,
          },
        ],
      );
    }),
  );

  void test(
    "getting and setting config (unknown key)",
    gitTest(async (git) => {
      const key = "test.key";
      const boolVal = true;

      // key not defined
      assertDeepEqual(await git.getConfigCustom(key), undefined);
      await assertRejects(() => git.getConfigCustom(key, { check: true }), Git.Config.Error);

      // set key on local
      await git.setConfigCustom(key, boolVal);
      assertDeepEqual(await git.getConfigCustom(key, { type: "bool" }), boolVal);
      // global is still not set
      assertDeepEqual(await git.getConfigCustom(key, { global: true, type: "bool" }), undefined);

      // unset key on local
      await git.unsetConfigCustom(key);
      assertDeepEqual(await git.getConfigCustom(key), undefined);
    }),
  );

  void test(
    "getting and setting config (known key)",
    gitTest(async (git) => {
      // Identity used for commits comes from environment variables
      // (see testConfigureGit), so it must be set explicitly to be readable as config.
      await git.setUser(TEST_GIT_USER_NAME, TEST_GIT_USER_EMAIL);
      assertDeepEqual<string | undefined>(await git.getConfig("user.name"), TEST_GIT_USER_NAME);

      await git.setConfig("core.abbrev", 8);
      assertDeepEqual<number | undefined>(await git.getConfig("core.abbrev"), 8);

      await git.setConfig("rebase.autoStash", true);
      assertDeepEqual<boolean | undefined>(await git.getConfig("rebase.autoStash"), true);
      await git.setConfig("rebase.autoStash", false);
      assertDeepEqual<boolean | undefined>(await git.getConfig("rebase.autoStash"), false);

      // setting boolean config to non-boolean value shouuld work but triggers type error
      // @ts-expect-error
      await git.setConfig("rebase.autoStash", "invalid");
    }),
  );

  void test(
    "diff + getBlob",
    gitTest(async (git) => {
      const TEST1_TXT = "test1.txt";
      await commitFile(git, TEST1_TXT, "test line", "test1");
      const firstCommit = await git.revParseHead();
      const TEST2_TXT = "test2.txt";
      const TEST2_CONTENT = "test line 2";
      await commitFile(git, TEST2_TXT, TEST2_CONTENT, "test1");
      const TEST3_TXT = "test3.txt";
      const TEST3_CONTENT = "test line 3";
      await commitFile(git, TEST3_TXT, TEST3_CONTENT, "test1");
      assertDeepEqual((await git.lsFiles(undefined, { cached: true })).toSorted(), [
        TEST1_TXT,
        TEST2_TXT,
        TEST3_TXT,
      ]);

      const lastCommit = await git.revParseHead();
      const diff = await git.diffParse(`${firstCommit}..${lastCommit}`);
      assertDeepEqual(Object.keys(diff), [TEST2_TXT, TEST3_TXT]);
      for (const file of [TEST2_TXT, TEST3_TXT]) {
        assertDeepEqual(omit(diff[file], "dstFile"), {
          srcFile: undefined,
          stat: { binary: false, insertions: 1, deletions: 0 },
          status: Git.Diff.FileStatus.ADD,
        });
        assertDeepEqual(omit(diff[file].dstFile!, "blob"), { path: file, mode: "100644" });
      }
      assertDeepEqual((await git.getBlob(diff[TEST2_TXT].dstFile!.blob)).toString(), TEST2_CONTENT);
    }),
  );

  void test(
    "commit exists",
    gitTest(async (git) => {
      await commitFile(git, "test1.txt", "test line", "test1");
      const commit = await git.revParseHead();
      assert(await git.commitExists(commit));
      assert(await git.commitExists(gitShortHash(commit)));
      assert(!(await git.commitExists("deadbeef")));
    }),
  );

  void test(
    "rev-parse directories",
    gitTest(async (git) => {
      const toplevel = await git.showToplevel();
      assertDeepEqual(toplevel, process.cwd());

      const gitDir = pathJoin(process.cwd(), Git.DEFAULT_GIT_DIR);
      assertDeepEqual(await git.resolveGitDir(gitDir), gitDir);
    }),
  );

  void test(
    "adhoc editor script",
    testInDir(async () => {
      await using editor = await Git.Editor.create();
      // fail early if the editor script hangs (e.g. server not responding)
      const runOptions = { timeout: 5000 } satisfies Subprocess.RunOptions;

      const file = "edited.txt";
      await writeFile(file, "hello");
      editor.enqueueEdit((text) => text.toUpperCase());
      const okResult = await Subprocess.run([editor.script, file], { ...runOptions, check: true });
      assertDeepEqual(okResult.exitCode, 0);
      assertDeepEqual(await readFile(file, "utf8"), "HELLO");

      // throwing operation => exit code 1, error recorded with passed text
      editor.enqueueEdit(() => {
        throw new Error("operation failed");
      });
      const failResult = await Subprocess.run([editor.script, file], runOptions);
      assertDeepEqual(failResult.exitCode, 1);
      assertDeepEqual(editor.errors.length, 1);
      assert(editor.errors[0] instanceof Git.Editor.EditError);
      assertDeepEqual(editor.errors[0].text, "HELLO");

      // empty queue => exit code 1
      const emptyResult = await Subprocess.run([editor.script, file], runOptions);
      assertDeepEqual(emptyResult.exitCode, 1);
      assertDeepEqual(editor.errors.length, 2);

      // wrong number of arguments => script itself exits 1 without contacting server
      const badArgsResult = await Subprocess.run([editor.script, file, "extra"], {
        ...runOptions,
        stderr: "pipe",
      });
      assertDeepEqual(badArgsResult.exitCode, 1);
      assertDeepEqual(editor.errors.length, 2);
    }),
  );

  void test(
    "adhoc editor drives interactive rebase",
    gitTest(async (git) => {
      await commitFile(git, "file1.txt", "content1", "commit1");
      await commitFile(git, "file2.txt", "content2", "commit2");
      const commit2Hash = await git.revParseHead();
      await commitFile(git, "file3.txt", "content3", "commit3");

      // drop the middle commit (commit2)
      await git.rebaseDrop(commit2Hash);

      const subjects = (await git.logParse()).map((entry) => entry.subject);
      assertDeepEqual(subjects, ["commit3", "commit1"]);
    }),
  );

  void test(
    "interactive rebase rewords commit message",
    gitTest(async (git) => {
      await commitFile(git, "file1.txt", "content1", "commit1");
      await commitFile(git, "file2.txt", "content2", "commit2\n\nbody");
      const commit2Hash = await git.revParseHead();
      await commitFile(git, "file3.txt", "content3", "commit3");

      // message editor receives text with git's `#` comment block stripped and trailing
      // newline, so appending works with plain concatenation
      const rewordedHash = await git.rebaseReword(commit2Hash, (message) => message + "appended");

      const log = await git.logParse();
      assertDeepEqual(
        log.map((e) => e.subject),
        ["commit3", "commit2", "commit1"],
      );
      assertDeepEqual(log[1].body, "body\nappended\n");
      // returned hash is the reworded commit's, captured when rebase stopped on `break`
      assertDeepEqual(rewordedHash, log[1].hash);
    }),
  );

  void test(
    "interactive rebase rewords range of commits",
    gitTest(async (git) => {
      await commitFile(git, "file1.txt", "content1", "commit1");
      const baseHash = await git.revParseHead();
      await commitFile(git, "file2.txt", "content2", "commit2");
      await commitFile(git, "file3.txt", "content3", "commit3");
      await commitFile(git, "file4.txt", "content4", "commit4");
      const tipHash = await git.revParseHead();
      await commitFile(git, "file5.txt", "content5", "commit5");

      // reword commit2..commit4 (3 commits), commit1 (base) and commit5 stay unchanged
      const newTipHash = await git.rebaseRewordRange(baseHash, tipHash, (message) =>
        message.replace(/^commit/, "reworded commit"),
      );

      const log = await git.logParse();
      assertDeepEqual(
        log.map((e) => e.subject),
        ["commit5", "reworded commit4", "reworded commit3", "reworded commit2", "commit1"],
      );
      // base commit is untouched, returned hash is the new tip (reworded commit4)
      assertDeepEqual(log[4].hash, baseHash);
      assertDeepEqual(newTipHash, log[1].hash);

      // commits not reachable from HEAD are rejected before rebasing;
      // tipHash is the pre-reword tip, replaced during the rebase above
      await assertRejects(() => git.rebaseRewordRange(baseHash, tipHash, (message) => message));
      await assertRejects(() => git.rebaseRewordRange(tipHash, Git.HEAD, (message) => message));
      await assertRejects(() => git.rebaseDrop(tipHash));
    }),
  );

  void test(
    "git log filtering",
    gitTest(async (git) => {
      await commitFile(git, "test1.txt", "test line", "commit1\n\nfoo bar");
      // make commits have different seconds in commit date
      await setTimeout(1500);
      await commitFile(git, "test2.txt", "test line", "commit2\n\nfoo qux");

      const log1 = await git.logParse(undefined, { grep: "bar" });
      assertDeepEqual(log1.length, 1);
      const fooBarEntry = log1[0];
      assertDeepEqual(fooBarEntry.subject, "commit1");

      // filter by commit date greater than that of the first commit, only second commit should match
      const log2 = await git.logParse(undefined, {
        after: addToDate(fooBarEntry.committerDate, { seconds: 1 }),
        grep: "foo",
        fixedStrings: true,
      });
      assertDeepEqual(log2.length, 1);
      assertDeepEqual(log2[0].subject, "commit2");
    }),
  );
});
