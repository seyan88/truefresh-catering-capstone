type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

/**
 * In-memory TTL cache + singleflight anti-stampede (pola SATYA Spatial Gateway).
 * Melindungi SQLite saat >= 100 pengguna konkuren membaca endpoint ringkasan secara bersamaan.
 */
export class TtlSingleflightCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  async getOrCompute<T>(key: string, ttlMs: number, compute: () => Promise<T> | T): Promise<T> {
    const now = Date.now();
    const existing = this.store.get(key) as CacheEntry<T> | undefined;
    if (existing && existing.expiresAt > now) {
      return existing.value;
    }

    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) {
      return pending;
    }

    const work = Promise.resolve()
      .then(() => compute())
      .then((value) => {
        this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, work);
    return work;
  }

  invalidatePrefix(prefix: string): void {
    for (const k of this.store.keys()) {
      if (k.startsWith(prefix)) {
        this.store.delete(k);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }
}
