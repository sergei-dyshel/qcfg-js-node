import { assert } from "@sergei-dyshel/typescript/error";
import { Repository } from "es-git";

export { openRepository } from "es-git";

export { Repository };

export function getBlob(repo: Repository, hash: string): Uint8Array {
  const obj = repo.getObject(hash);
  assert(obj.type() === "Blob");
  return obj.peelToBlob().content();
}
