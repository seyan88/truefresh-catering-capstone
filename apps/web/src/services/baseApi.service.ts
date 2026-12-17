import { useUiStore } from '../stores/useUiStore';

function redirectToLoginOnUnauthorized() {
  const { clearAuthSession } = useUiStore.getState();
  clearAuthSession();
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

async function tryRefreshJwtToken(): Promise<string | null> {
  const { refreshToken, updateAccessToken } = useUiStore.getState();
  if (!refreshToken) return null;

  try {
    const res = await fetch('/api/v1/authentications', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      credentials: 'include',
    });

    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      data?: { accessToken?: string };
    };

    if (!res.ok || json.success === false || !json.data?.accessToken) {
      return null;
    }

    updateAccessToken(json.data.accessToken);
    return json.data.accessToken;
  } catch {
    return null;
  }
}

/**
 * Kelas dasar OOP untuk komunikasi HTTP Frontend -> Backend Express v5.
 * Menyediakan injeksi peran RBAC, JWT Bearer token + auto-refresh,
 * penanganan 401 -> /login, dukungan Idempotency-Key, dan deduplikasi request in-flight.
 */
export abstract class BaseApiService {
  private static readonly inflightByKey = new Map<string, Promise<unknown>>();

  protected async request<T>(
    url: string,
    init?: RequestInit,
    idempotencyKey?: string,
  ): Promise<T> {
    const state = useUiStore.getState();
    const isAuthEndpoint = url.includes('/api/v1/authentications');
    const isReviewPinEndpoint =
      url.includes('/api/v1/review-auth/') || url.includes('/api/v1/reviews');

    const buildHeaders = (token: string | null) => {
      const headers = new Headers(init?.headers ?? {});
      headers.set('x-tf-role', state.activeRole);
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (idempotencyKey && !headers.has('Idempotency-Key')) {
        headers.set('Idempotency-Key', idempotencyKey);
      }
      if (!(init?.body instanceof FormData) && init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return headers;
    };

    const dedupeKey = idempotencyKey ? `${init?.method ?? 'GET'}:${url}:${idempotencyKey}` : null;
    if (dedupeKey) {
      const existing = BaseApiService.inflightByKey.get(dedupeKey) as Promise<T> | undefined;
      if (existing) return existing;
    }

    const work = (async () => {
      let res = await fetch(url, {
        ...init,
        headers: buildHeaders(state.accessToken),
        credentials: 'include',
      });

      if (res.status === 401 && !isAuthEndpoint && !isReviewPinEndpoint) {
        if (state.refreshToken) {
          const nextToken = await tryRefreshJwtToken();
          if (nextToken) {
            res = await fetch(url, {
              ...init,
              headers: buildHeaders(nextToken),
              credentials: 'include',
            });
          }
        }
      }

      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: T;
        error?: { code?: string; message?: string };
      };

      if (
        res.status === 401 &&
        !isAuthEndpoint &&
        !isReviewPinEndpoint &&
        json.error?.code !== 'ERR_PIN_001'
      ) {
        redirectToLoginOnUnauthorized();
      }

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