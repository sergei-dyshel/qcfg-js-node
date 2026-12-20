/**
 * @file Cache of JSON-serializable values and of binary data over any {@link KVCache} store.
 */

import { FileCache } from "../file-cache";
import { KVCache } from "./kv-cache";

export { FileCache };

export interface CacheRetrievalOptions<V> {
  /**
   * Condition under which to ignore cache and retrieve resource.
   *
   * @param entry Can be used to determine staleness of the entry
   */
  condition?: (entry: KVCache.Entry<V>) => boolean;

  /** Ignore cache and force retrieval */
  force?: boolean;

  /**
   * Combine cached and retrieved into result value
   *
   * If function return only part of the new value, e.g. new records since last retrieval, this
   * callback can be used to merge data
   */
  combine?: (cached: KVCache.Entry<V>, retrieved: GlobalCache.Value<V>) => GlobalCache.Value<V>;
}

export class GlobalCache<S extends KVCache = KVCache> {
  bypass = false;

  constructor(
    /** Store holding the serialized values. */
    readonly store: S,
  ) {}

  /**
   * Get the cached value of the key, or `undefined` if it has none or the cache is bypassed.
   */
  async get<V>(key: string): Promise<KVCache.Entry<V> | undefined> {
    if (this.bypass) return undefined;
    try {
      const result = await this.store.read(key);
      return { data: JSON.parse(new TextDecoder().decode(result.data)) as V, time: result.time };
    } catch (err) {
      if (err instanceof KVCache.KeyDoesNotExistError) return undefined;
      throw err;
    }
  }

  protected async set(key: string, value: unknown, options?: { time?: Date }) {
    const data = new TextEncoder().encode(JSON.stringify(value));
    await this.store.write(key, data, { time: options?.time });
  }

  async retrieve<V>(
    key: string,
    /**
     * Get new value for the key.
     *
     * @param cached Current value in the cache, its timestamp can be used to augment value with new
     *   data, e.g. return new records added after previous timestamp
     */
    func: (cached?: KVCache.Entry<V>) => Promise<GlobalCache.Value<V>>,
    options?: CacheRetrievalOptions<V>,
  ): Promise<KVCache.Entry<V>> {
    const cached = await this.get<V>(key);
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

  /**
   * Get the binary data of a key, stored as it is rather than as JSON, retrieving it when missing.
   */
  async retrieveBytes(key: string, func: () => Promise<Uint8Array>): Promise<Uint8Array> {
    if (!this.bypass) {
      try {
        return (await this.store.read(key)).data;
      } catch (err) {
        if (!(err instanceof KVCache.KeyDoesNotExistError)) throw err;
      }
    }
    const data = await func();
    await this.store.write(key, data);
    return data;
  }

  /** Remove the values stamped before `before`, or all of them, and return how many. */
  async wipe(before?: Date) {
    return await this.store.clear(before);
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
