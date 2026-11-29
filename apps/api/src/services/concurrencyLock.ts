/**
 * Mutex asinkron per kunci (FIFO promise queue) untuk mencegah race condition
 * ketika dua atau lebih request konkuren menyentuh key/idempotency/orderId yang sama.
 */
export class AsyncKeyMutex {
  private readonly queues = new Map<string, Promise<unknown>>();

  async runExclusive<T>(key: string, task: () => Promise<T> | T): Promise<T> {
    const previous = this.queues.get(key) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const tail = previous.catch(() => undefined).then(() => gate);
    this.queues.set(key, tail);

    try {
      await previous.catch(() => undefined);
      return await task();
    } finally {
      release();
      if (this.queues.get(key) === tail) {
        this.queues.delete(key);
      }
    }
  }
}
