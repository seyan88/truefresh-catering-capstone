import { useUiStore } from '../stores/useUiStore';

function redirectToLoginOnUnauthorized() {
  const { clearAuthSession } = useUiStore.getState();
  clearAuthSession();
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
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

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const state = useUiStore.getState();
  const isAuthEndpoint = url.includes('/api/v1/authentications');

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

  // Auto-refresh JWT jika menerima 401 pada endpoint non-login
  if (res.status === 401 && !isAuthEndpoint) {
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

    // Jika tetap 401 setelah refresh (atau tidak punya refreshToken), bersihkan sesi & arahkan ke /login
    if (res.status === 401) {
      redirectToLoginOnUnauthorized();
    }
  }

  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    error?: { code?: string; message?: string };
  };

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