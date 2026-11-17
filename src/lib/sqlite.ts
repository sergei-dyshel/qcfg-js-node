/**
 * @file SQLite utilities over the built-in `node:sqlite` module, such as a key-value cache.
 */

import { LoggableError } from "@sergei-dyshel/typescript/error";
// DEP: switch to `Database` and `Statement`, their names since Node 26.11 (DEP0210, DEP0211)
import type { DatabaseSync, SQLOutputValue, StatementSync } from "node:sqlite";
import { KVCache } from "./kv-cache";

/** Connection settings for {@link setPragmas}, each left as SQLite has it when not given. */
export interface PragmaOptions {
  /** How the database journals its transactions, `wal` letting reads run during a write. */
  journalMode?: "delete" | "truncate" | "persist" | "memory" | "wal" | "off";

  /** How often SQLite waits for writes to reach the disk. */
  synchronous?: "off" | "normal" | "full" | "extra";

  /** Size of the page cache, in megabytes. */
  cacheSizeMb?: number;

  /** Size of the memory map of the database file, in megabytes. */
  mmapSizeMb?: number;
}

/**
 * Apply the given settings to a database connection, leaving the others as they are.
 *
 * NOTE: call it for every connection. Only the `wal` journal mode is kept in the database file.
 * Every other setting lasts as long as the connection.
 */
export function setPragmas(db: DatabaseSync, options: PragmaOptions) {
  if (options.journalMode !== undefined) {
    // SQLite keeps the current mode when it cannot switch, e.g. an in-memory database to `wal`
    const row = db.prepare(`PRAGMA journal_mode = ${options.journalMode}`).get();
    const mode = row?.["journal_mode"];
    if (mode !== options.journalMode)
      throw new LoggableError(
        `Journal mode stayed ${String(mode)} instead of switching to ${options.journalMode}`,
      );
  }
  if (options.synchronous !== undefined) db.exec(`PRAGMA synchronous = ${options.synchronous}`);
  // a negative cache size is in KiB, a positive one in pages
  if (options.cacheSizeMb !== undefined)
    db.exec(`PRAGMA cache_size = ${-Math.ceil(options.cacheSizeMb * 1024)}`);
  if (options.mmapSizeMb !== undefined)
    db.exec(`PRAGMA mmap_size = ${Math.ceil(options.mmapSizeMb * 1024 * 1024)}`);
}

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
  private readonly clearBeforeStmt: StatementSync;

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
      this.clearBeforeStmt = db.prepare(`DELETE FROM "${table}" WHERE time < ?`);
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

  clear(before?: Date) {
    try {
      const result =
        before === undefined ? this.clearStmt.run() : this.clearBeforeStmt.run(before.getTime());
      return Number(result.changes);
    } catch (err) {
      throw new KVCache.WriteError(`Failed to clear table: ${this.table}`, { cause: err });
    }
  }
}
