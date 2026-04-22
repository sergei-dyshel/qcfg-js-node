import { openRepository } from "es-git";

const repo = await openRepository(process.argv[2] ?? ".");
console.log(repo.revparse("HEAD"));
const commit = repo.getCommit(repo.revparse("HEAD").from!);
console.log("Commit: ", commit.message());
const diff = repo.diffIndexToWorkdir(undefined /* index */, {});
console.log(diff.print({ format: "Patch" }));
