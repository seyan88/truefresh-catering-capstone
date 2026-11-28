import { useUiStore } from '../stores/useUiStore';

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const role = useUiStore.getState().activeRole;
  const headers = new Headers(init?.headers ?? {});
  headers.set('x-tf-role', role);
  if (!(init?.body instanceof FormData) && init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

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
