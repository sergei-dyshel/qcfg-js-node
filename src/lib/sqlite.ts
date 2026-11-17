/**
 * @file SQLite utilities over the built-in `node:sqlite` module, such as a key-value cache.
 */

// DEP: switch to `Database` and `Statement`, their names since Node 26.11 (DEP0210, DEP0211)
import type { DatabaseSync, SQLOutputValue, StatementSync } from "node:sqlite";
import { KVCache } from "./kv-cache";

/**
 * SQLite-backed implementation of {@link KVCache}, with one table per cache.
 *
 * NOTE: the caller opens and closes the database. Open it with a `timeout` so that parallel writes
 * from several connections wait for the lock instead of failing with `database is locked`.
 */
export class SqliteCache implements KVCache {
  private readonly selectStmt: StatementSync;
  private readonly upsertStmt: StatementSync;
  private readonly deleteStmt: StatementSync;
  private readonly existsStmt: StatementSync;
  private readonly keysStmt: StatementSync;
  private readonly clearStmt: StatementSync;

  constructor(
    /** Database holding the table. */
    db: DatabaseSync,
    /**
     * Table holding the records, so one database can hold several caches.
     *
     * NOTE: the name goes into the SQL statements unescaped, so it must be a plain identifier.
     */
    readonly table: string,
  ) {
    try {
      db.exec(
        `CREATE TABLE IF NOT EXISTS "${table}" ` +
          "(key TEXT PRIMARY KEY, data BLOB NOT NULL, time INTEGER NOT NULL) STRICT",
      );
      this.selectStmt = db.prepare(`SELECT data, time FROM "${table}" WHERE key = ?`);
      this.upsertStmt = db.prepare(
        `INSERT INTO "${table}" (key, data, time) VALUES (?, ?, ?) ` +
          "ON CONFLICT(key) DO UPDATE SET data = excluded.data, time = excluded.time",
      );
      this.deleteStmt = db.prepare(`DELETE FROM "${table}" WHERE key = ?`);
      this.existsStmt = db.prepare(`SELECT 1 FROM "${table}" WHERE key = ?`);
      this.keysStmt = db.prepare(`SELECT key FROM "${table}"`);
      this.clearStmt = db.prepare(`DELETE FROM "${table}"`);
    } catch (err) {
      throw new KVCache.Error(`Failed to set up table: ${table}`, { cause: err });
    }
  }

  read(key: string): KVCache.Entry {
    let row: Record<string, SQLOutputValue> | undefined;
    try {
      row = this.selectStmt.get(key);
    } catch (err) {
      throw new KVCache.ReadError(`Failed to read ${key} from table: ${this.table}`, {
        cause: err,
      });
    }
    if (!row) throw new KVCache.KeyDoesNotExistError(`Key does not exist: ${key}`);
    return { data: row["data"] as Uint8Array, time: new Date(row["time"] as number) };
  }

  write(key: string, data: Uint8Array, options?: KVCache.WriteOptions) {
    try {
      this.upsertStmt.run(key, data, (options?.time ?? new Date()).getTime());
    } catch (err) {
      throw new KVCache.WriteError(`Failed to write ${key} to table: ${this.table}`, {
        cause: err,
      });
    }
  }

  delete(key: string) {
    try {
      return Number(this.deleteStmt.run(key).changes) > 0;
    } catch (err) {
      throw new KVCache.WriteError(`Failed to delete ${key} from table: ${this.table}`, {
        cause: err,
      });
    }
  }

  has(key: string) {
    try {
      return this.existsStmt.get(key) !== undefined;
    } catch (err) {
      throw new KVCache.ReadError(`Failed to look up ${key} in table: ${this.table}`, {
        cause: err,
      });
    }
  }

  keys() {
    try {
      return this.keysStmt.all().map((row) => row["key"] as string);
    } catch (err) {
      throw new KVCache.ReadError(`Failed to list keys of table: ${this.table}`, {
        cause: err,
      });
    }
  }

  clear() {
    try {
      this.clearStmt.run();
    } catch (err) {
      throw new KVCache.WriteError(`Failed to clear table: ${this.table}`, { cause: err });
    }
  }
}
