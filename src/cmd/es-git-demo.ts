import { openRepository, type RebaseOperation } from "es-git";

const repo = await openRepository(".");
console.log(repo.revparse("HEAD"));
const commit = repo.getCommit(repo.revparse("HEAD").from!);
console.log("Commit: ", commit.message());
const diff = repo.diffIndexToWorkdir(undefined /* index */, {});
console.log("Diff:\n", diff.print({ format: "Patch" }));

const rebase = repo.rebase(null, repo.getAnnotatedCommit(repo.getCommit(process.argv[2])), null);
let op: RebaseOperation | null;
for (;;) {
  op = rebase.next();
  if (op === null) break;
  console.log("op: ", op);

  const commit = repo.getCommit(op.id);
  rebase.commit({
    committer: {
      name: commit.committer().name,
      email: commit.committer().email,
      timeOptions: { timestamp: commit.committer().timestamp, offset: 0 },
    },
    message: commit.message() + "\nblabla",
  });
}
rebase.finish();
