import { useUiStore } from '../stores/useUiStore';

/**
 * Kelas dasar OOP untuk komunikasi HTTP Frontend -> Backend Express v5.
 * Menyediakan injeksi peran RBAC, dukungan Idempotency-Key, dan deduplikasi request in-flight.
 */
export abstract class BaseApiService {
  private static readonly inflightByKey = new Map<string, Promise<unknown>>();

  protected async request<T>(
    url: string,
    init?: RequestInit,
    idempotencyKey?: string,
  ): Promise<T> {
    const role = useUiStore.getState().activeRole;
    const headers = new Headers(init?.headers ?? {});
    headers.set('x-tf-role', role);

    if (idempotencyKey && !headers.has('Idempotency-Key')) {
      headers.set('Idempotency-Key', idempotencyKey);
    }
    if (!(init?.body instanceof FormData) && init?.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const dedupeKey = idempotencyKey ? `${init?.method ?? 'GET'}:${url}:${idempotencyKey}` : null;
    if (dedupeKey) {
      const existing = BaseApiService.inflightByKey.get(dedupeKey) as Promise<T> | undefined;
      if (existing) return existing;
    }

    const work = (async () => {
      const res = await fetch(url, {
        ...init,
        headers,
        credentials: 'include',
      });

      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: T;
        error?: { code?: string; message?: string };
      };

      if (!res.ok || json.success === false) {
        throw new Error(json.error?.message || `Request gagal (${res.status})`);
      }

      return json.data as T;
    })();

    if (dedupeKey) {
      BaseApiService.inflightByKey.set(dedupeKey, work);
      try {
        return await work;
      } finally {
        BaseApiService.inflightByKey.delete(dedupeKey);
      }
    }

    return work;
  }
}
