import { assertDeepEqual, assertRejects } from "@sergei-dyshel/typescript/error";
import { suite, test } from "@sergei-dyshel/typescript/testing";
import { mkdir, writeFile } from "node:fs/promises";
import { Git } from "../lib/git";
import { absPath, pathJoin } from "../lib/path";
import { Proj } from "../lib/proj";
import {
  logger,
  testConfigureGit,
  testConfigureLogging,
  testInDir,
  verifyFile,
} from "../lib/testing";

const ORIGIN_DIR = "origin";
const PROJ_FILE = "proj-file.txt";

/** Second project file, for tests needing more than one file tracked in origin. */
const SECOND_PROJ_FILE = "second-proj-file.txt";
const SECOND_PROJ_FILE_CONTENT = fileContent(["only in origin"]);

/** Name of the dummy merge tool, see {@link configureMergetool}. */
const MERGETOOL = "test-mergetool";

/**
 * Content of the project file, as lines.
 *
 * Multi-line so that changes to lines far apart can be merged without conflicts: git diff hunks
 * carry 3 context lines on each side, so changing the first and the last line produces hunks
 * covering lines 1-4 and 7-10, which do not overlap.
 */
const PROJ_FILE_LINES = Array.from({ length: 10 }, (_, i) => `line ${i + 1}`);
const PROJ_FILE_CONTENT = fileContent(PROJ_FILE_LINES);

const gitOptions: Git.RunOptions = { log: { logger, shouldLog: true } };

testConfigureLogging();
testConfigureGit();

void suite("proj", () => {
  void test(
    "clone fetches origin files and hides them from user repo",
    testInDir(async () => {
      const originGit = await createOrigin();
      await commitInOrigin(originGit, PROJ_FILE, PROJ_FILE_CONTENT);

      const { proj, userGit } = await createUserRepoAndClone("user");

      // project file was fetched and is tracked in the project repo
      await verifyFile(pathJoin("user", PROJ_FILE), PROJ_FILE_CONTENT);
      assertDeepEqual(await proj.lsFiles(), [PROJ_FILE]);

      // neither the project file nor the project git dir shows up in the user repo
      assertDeepEqual(await userGit.status(), []);

      // pulling again is a no-op, project repo stays clean
      assertDeepEqual(await proj.pull(), false);
      assertDeepEqual(await proj.changedFiles(), []);
      assertDeepEqual(await userGit.status(), []);

      // pushing is not needed either, nothing was changed locally
      assertDeepEqual(await proj.push(), false);
    }),
  );

  void test(
    "clone materializes only the files missing from the user repo",
    testInDir(async () => {
      const originGit = await createOrigin();
      await commitInOrigin(originGit, PROJ_FILE, PROJ_FILE_CONTENT);
      await commitInOrigin(originGit, SECOND_PROJ_FILE, SECOND_PROJ_FILE_CONTENT);

      const userGit = await initUserRepo("user");

      // user has their own version of one of the project files before cloning
      const ownLines = [...PROJ_FILE_LINES];
      ownLines[0] = "written by user before cloning";
      const ownContent = fileContent(ownLines);
      await writeFile(pathJoin("user", PROJ_FILE), ownContent);

      const proj = await cloneIntoUserRepo("user");

      // both files are tracked, but only the missing one was checked out from origin
      assertDeepEqual(await proj.lsFiles(), [PROJ_FILE, SECOND_PROJ_FILE]);
      await verifyFile(pathJoin("user", SECOND_PROJ_FILE), SECOND_PROJ_FILE_CONTENT);
      await verifyFile(pathJoin("user", PROJ_FILE), ownContent);

      // the file kept intact is the only one left to review, i.e. the checked out one is not
      // reported as modified
      assertDeepEqual(await proj.changedFiles(), [PROJ_FILE]);

      // both files are hidden from the user repo, including the one it had before cloning
      assertDeepEqual(await userGit.status(), []);

      // pulling changes nothing, the local version is kept until pushed or reverted
      assertDeepEqual(await proj.pull(), false);
      await verifyFile(pathJoin("user", PROJ_FILE), ownContent);
    }),
  );

  void test(
    "file added in one user repo is pushed to origin and pulled into another",
    testInDir(async () => {
      const originGit = await createOrigin();
      const first = await createUserRepoAndClone("user1");
      const second = await createUserRepoAndClone("user2");

      // add a new proj file in the first user repo
      const filePath = pathJoin("user1", PROJ_FILE);
      await writeFile(filePath, PROJ_FILE_CONTENT);
      await first.proj.add([filePath], { exclude: true });

      // file is tracked by the proj-clone repo but invisible in the user repo
      assertDeepEqual(await first.proj.lsFiles(), [PROJ_FILE]);
      assertDeepEqual(await first.userGit.status(), []);

      // commit it, like `proj git commit` (or the GUI tool) would
      await first.proj.git.commit({ message: "Add project file" });
      assertDeepEqual(await first.proj.push(), true);

      // origin received the file; its working tree is updated by the push itself
      assertDeepEqual(await originGit.lsFiles([]), [PROJ_FILE]);
      await verifyFile(pathJoin(ORIGIN_DIR, PROJ_FILE), PROJ_FILE_CONTENT);

      // second user repo picks the file up and keeps it invisible there
      assertDeepEqual(await second.proj.pull({ exclude: true }), true);
      await verifyFile(pathJoin("user2", PROJ_FILE), PROJ_FILE_CONTENT);
      assertDeepEqual(await second.proj.lsFiles(), [PROJ_FILE]);
      assertDeepEqual(await second.userGit.status(), []);

      // change the file at its start in the first repo and push
      const pushedLines = [...PROJ_FILE_LINES];
      pushedLines[0] = "changed in first repo";
      await writeFile(pathJoin("user1", PROJ_FILE), fileContent(pushedLines));
      await first.proj.git.commit({ all: true, message: "Change first line" });
      assertDeepEqual(await first.proj.push(), true);

      // change the same file at its end in the second repo, leaving it uncommitted
      const localLines = [...PROJ_FILE_LINES];
      localLines[localLines.length - 1] = "changed in second repo";
      await writeFile(pathJoin("user2", PROJ_FILE), fileContent(localLines));

      // pulling merges both changes: the local one is autostashed and reapplied on top
      assertDeepEqual(await second.proj.pull(), true);
      const mergedLines = [...PROJ_FILE_LINES];
      mergedLines[0] = "changed in first repo";
      mergedLines[mergedLines.length - 1] = "changed in second repo";
      await verifyFile(pathJoin("user2", PROJ_FILE), fileContent(mergedLines));

      // local change is still uncommitted, and no conflict was left behind
      assertDeepEqual(await second.proj.changedFiles(), [PROJ_FILE]);
      assertDeepEqual(await second.proj.git.lsFiles([], { unmerged: true }), []);
      assertDeepEqual(await second.userGit.status(), []);

      // push the merged state back, so both repos and origin agree on it
      await second.proj.git.commit({ all: true, message: "Change last line" });
      assertDeepEqual(await second.proj.push(), true);
      await verifyFile(pathJoin(ORIGIN_DIR, PROJ_FILE), fileContent(mergedLines));
      assertDeepEqual(await first.proj.pull(), true);
      await verifyFile(pathJoin("user1", PROJ_FILE), fileContent(mergedLines));

      // now make conflicting changes: both repos change the same line
      const conflictingPushed = [...mergedLines];
      conflictingPushed[0] = "conflicting change in first repo";
      await writeFile(pathJoin("user1", PROJ_FILE), fileContent(conflictingPushed));
      await first.proj.git.commit({ all: true, message: "Conflicting change" });
      assertDeepEqual(await first.proj.push(), true);

      const conflictingLocal = [...mergedLines];
      conflictingLocal[0] = "conflicting change in second repo";
      await writeFile(pathJoin("user2", PROJ_FILE), fileContent(conflictingLocal));

      // resolve the conflict by keeping the local change. Note that in a conflict caused by
      // re-applying the autostash the roles are inverted compared to a rebase conflict: $LOCAL is
      // the version pulled from origin, while $REMOTE is the stashed local change.
      await configureMergetool(second.proj, 'cp "$REMOTE" "$MERGED"');
      assertDeepEqual(await second.proj.pull(), true);

      // conflict is resolved and nothing is left unmerged
      assertDeepEqual(await second.proj.git.lsFiles([], { unmerged: true }), []);
      await verifyFile(pathJoin("user2", PROJ_FILE), fileContent(conflictingLocal));

      // pulled commit landed in history, the resolution is left staged on top of it
      assertDeepEqual(
        await second.proj.git.isAncestor(await first.proj.git.revParseHead(), Git.HEAD),
        true,
      );
      assertDeepEqual(await second.proj.git.diffNameOnly([], { cached: true }), [PROJ_FILE]);

      // the user repo is unaffected by the conflict, in particular no *.orig file is left behind
      assertDeepEqual(await second.userGit.status(), []);
    }),
  );

  void test(
    "pull and push report whether the operation was needed and refuse when told to",
    testInDir(async () => {
      const originGit = await createOrigin();
      await commitInOrigin(originGit, PROJ_FILE, PROJ_FILE_CONTENT);
      const { proj } = await createUserRepoAndClone("user");

      // nothing to do: not needed, so not refused even when refusing everything
      assertDeepEqual(await proj.pull({ proceed: false }), false);
      assertDeepEqual(await proj.push({ proceed: false }), false);

      // with changes to pull, refusing throws instead of silently doing nothing
      const pulledLines = [...PROJ_FILE_LINES];
      pulledLines[0] = "changed in origin";
      await commitInOrigin(originGit, PROJ_FILE, fileContent(pulledLines));
      await assertRejects(() => proj.pull({ proceed: false }), Proj.Aborted);
      // refusing left the file untouched
      await verifyFile(pathJoin("user", PROJ_FILE), PROJ_FILE_CONTENT);
      // confirming pulls it
      assertDeepEqual(await proj.pull({ proceed: true }), true);
      await verifyFile(pathJoin("user", PROJ_FILE), fileContent(pulledLines));

      // same for push
      const pushedLines = [...pulledLines];
      pushedLines[pushedLines.length - 1] = "changed locally";
      await writeFile(pathJoin("user", PROJ_FILE), fileContent(pushedLines));
      await proj.git.commit({ all: true, message: "Change last line" });
      await assertRejects(() => proj.push({ proceed: false }), Proj.Aborted);
      await verifyFile(pathJoin(ORIGIN_DIR, PROJ_FILE), fileContent(pulledLines));
      assertDeepEqual(await proj.push({ proceed: true }), true);
      await verifyFile(pathJoin(ORIGIN_DIR, PROJ_FILE), fileContent(pushedLines));

      // instance-wide option is used when no per-call one is given
      const refusing = new Proj({ root: "user", proceed: false });
      await commitInOrigin(originGit, PROJ_FILE, fileContent(PROJ_FILE_LINES));
      await assertRejects(() => refusing.pull(), Proj.Aborted);
      // and a per-call option overrides it
      assertDeepEqual(await refusing.pull({ proceed: true }), true);
    }),
  );
});

// PRIVATE

/** Join lines into text file content, i.e. with a trailing newline. */
function fileContent(lines: string[]) {
  return lines.map((line) => `${line}\n`).join("");
}

/** Create the origin repository holding project files. */
async function createOrigin() {
  await mkdir(ORIGIN_DIR);
  await Proj.initOrigin(ORIGIN_DIR);
  return new Git.Instance({ cwd: ORIGIN_DIR, ...gitOptions });
}

/** Commit a file directly in the origin repository. */
async function commitInOrigin(originGit: Git.Instance, file: string, content: string) {
  await writeFile(pathJoin(ORIGIN_DIR, file), content);
  await originGit.add(file);
  await originGit.commit({ message: `Add ${file}` });
}

/**
 * Create a user repository (the project the files are synced into) with a project repo cloned into
 * it.
 */
async function createUserRepoAndClone(dir: string) {
  const userGit = await initUserRepo(dir);
  const proj = await cloneIntoUserRepo(dir);
  return { proj, userGit };
}

/** Create a user repository without cloning the project repo into it yet. */
async function initUserRepo(dir: string) {
  await mkdir(dir);
  const userGit = new Git.Instance({ cwd: dir, ...gitOptions });
  await userGit.init({ initialBranch: Proj.BRANCH });
  await writeFile(pathJoin(dir, "README.md"), "readme");
  await userGit.add("README.md");
  await userGit.commit({ message: "Initial commit" });
  return userGit;
}

/** Clone the project repo into an existing user repository. */
async function cloneIntoUserRepo(dir: string) {
  const proj = new Proj({ root: dir, proceed: true });
  // remote path must be absolute, it is resolved relative to the project root
  await proj.clone(absPath(ORIGIN_DIR), { exclude: true });
  await configureMergetool(proj);
  return proj;
}

/**
 * Configure the merge tool `git mergetool` runs on conflicts.
 *
 * Without an explicitly configured tool, `git mergetool` picks whatever it finds installed (e.g.
 * `opendiff` on macOS) and waits for a GUI to be closed, hanging the test. The default `false`
 * command turns any unexpected conflict into a failing git command instead.
 *
 * @param command Shell command resolving the conflict, receiving the standard `$LOCAL` / `$REMOTE`
 *   / `$BASE` / `$MERGED` variables.
 */
async function configureMergetool(proj: Proj, command = "false") {
  await proj.git.setConfig("merge.tool", MERGETOOL);
  await proj.git.setConfigCustom(`mergetool.${MERGETOOL}.cmd`, command);
  await proj.git.setConfigCustom(`mergetool.${MERGETOOL}.trustExitCode`, true);
  // do not leave <file>.orig behind, it would show up as untracked in the user repo
  await proj.git.setConfig("mergetool.keepBackup", false);
}
