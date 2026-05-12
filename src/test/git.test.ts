import { gitShortHash } from "@sergei-dyshel/typescript";
import { addToDate } from "@sergei-dyshel/typescript/datetime";
import { assert, assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { omit } from "@sergei-dyshel/typescript/object";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import type { Awaitable } from "@sergei-dyshel/typescript/types";
import { writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { Git } from "../lib/git";
import { ModuleLogger } from "../lib/logging";
import { pathJoin } from "../lib/path";
import { testConfigureLogging, testInDir } from "../lib/testing";

const DEFAULT_BRANCH = "master";
const USER_NAME = "Test Tester";
const USER_EMAIL = "tester@test.com";
const logger = new ModuleLogger();

testConfigureLogging();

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
      await git.setUser(USER_NAME, USER_EMAIL);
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
            authorName: USER_NAME,
            authorEmail: USER_EMAIL,
            committerName: USER_NAME,
            committerEmail: USER_EMAIL,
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
      await git.setUser(USER_NAME, USER_EMAIL);

      assertDeepEqual<string | undefined>(await git.getConfig("user.name"), USER_NAME);
      assertDeepEqual<number | undefined>(await git.getConfig("core.abbrev"), 8);

      await git.setConfig("rebase.autoStash", true);
      assertDeepEqual<boolean | undefined>(await git.getConfig("rebase.autoStash"), true);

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
