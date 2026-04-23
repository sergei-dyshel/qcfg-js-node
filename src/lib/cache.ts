import { mkdirSync } from "node:fs";
import { FileCache } from "../file-cache";
import { emptyDir } from "./filesystem";

export { FileCache };

export interface CacheRetrievalOptions<V> {
  /**
   * Condition under which to ignore cache and retrieve resource.
   *
   * @param entry Can be used to determine staleness of the entry
   */
  condition?: (entry: FileCache.Entry<V>) => boolean;

  /** Ignore cache and force retrieval */
  force?: boolean;

  /**
   * Combine cached and retrieved into result value
   *
   * If function return only part of the new value, e.g. new records since last retrieval, this
   * callback can be used to merge data
   */
  combine?: (cached: FileCache.Entry<V>, retrieved: GlobalCache.Value<V>) => GlobalCache.Value<V>;
}

export class GlobalCache extends FileCache {
  bypass = false;

  constructor(
    /** Directory to store cache in */
    directory: string,
  ) {
    super(directory);
    mkdirSync(directory, { recursive: true });
  }

  protected async get<V>(key: string): Promise<FileCache.Entry<V> | undefined> {
    if (this.bypass) return undefined;
    try {
      const result = await this.read(key, { encoding: "utf8" });
      return { data: JSON.parse(result.data) as V, time: result.time };
    } catch (err) {
      if (err instanceof FileCache.KeyDoesNotExistError) return undefined;
      throw err;
    }
  }

  protected async set<V>(key: string, value: V, options?: { time?: Date }) {
    await this.write(key, JSON.stringify(value), { time: options?.time });
  }

  async retrieve<V>(
    key: string,
    /**
     * Get new value for the key.
     *
     * @param cached Current value in the cache, its timestamp can be used to augment value with new
     *   data, e.g. return new records added after previous timestamp
     */
    func: (cached?: FileCache.Entry<V>) => Promise<GlobalCache.Value<V>>,
    options?: CacheRetrievalOptions<V>,
  ): Promise<FileCache.Entry<V>> {
    const cached = await this.get<V>(key);
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    if (!cached || options?.force || options?.condition?.(cached)) {
      let result = await func(cached);
      if (cached && options?.combine) {
        result = options.combine(cached, result);
      }
      await this.set(key, result.data, { time: result.time });
      const entry = await this.get<V>(key);
      // entry should always exist after set, unless bypass is on
      return entry ?? { data: result.data, time: result.time ?? new Date() };
    }
    return cached;
  }

  async wipe() {
    await emptyDir(this.directory);
  }
}

export namespace GlobalCache {
  /**
   * Data to be store in cache.
   *
   * If `time` is not provided, use current time.
   */
  export interface Value<D> {
    data: D;
    time?: Date;
  }
}
