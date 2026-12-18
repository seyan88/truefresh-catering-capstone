import { useUiStore } from '../stores/useUiStore';

let refreshInFlightPromise: Promise<string | null> | null = null;

export function redirectToLoginOnUnauthorized() {
  const { clearAuthSession } = useUiStore.getState();
  clearAuthSession();
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

export async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlightPromise) {
    return refreshInFlightPromise;
  }

  const { refreshToken, updateAccessToken } = useUiStore.getState();
  if (!refreshToken) return null;

  refreshInFlightPromise = (async () => {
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
    } finally {
      refreshInFlightPromise = null;
    }
  })();

  return refreshInFlightPromise;
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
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
    if (!(init?.body instanceof FormData) && init?.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return headers;
  };

  let res = await fetch(url, {
    ...init,
    headers: buildHeaders(state.accessToken),
    credentials: 'include',
  });

  // Auto-refresh JWT jika menerima 401 pada endpoint non-login & non-review/PIN
  if (res.status === 401 && !isAuthEndpoint && !isReviewPinEndpoint) {
    if (state.refreshToken) {
      const newAccessToken = await tryRefreshAccessToken();
      if (newAccessToken) {
        res = await fetch(url, {
          ...init,
          headers: buildHeaders(newAccessToken),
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

  // Jika tetap 401 selain auth, review/PIN, dan ERR_PIN_001 -> bersihkan sesi & arahkan ke /login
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
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function todayIsoWitaClient(): string {
  const now = new Date();
  const witaMs = now.getTime() + 8 * 60 * 60 * 1000;
  return new Date(witaMs).toISOString().slice(0, 10);
}