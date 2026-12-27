import type { ApiErrorBody } from '@shared/types.ts';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}
async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const blob = body instanceof Blob;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method, credentials: 'same-origin',
      headers: { 'X-Requested-With': 'fragrance-web', ...(body !== undefined && { 'Content-Type': blob ? body.type : 'application/json' }) },
      ...(body !== undefined && { body: blob ? body : JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'No connection. Check your internet and try again.');
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data as ApiErrorBody | null)?.error;
    throw new ApiError(res.status, e?.code ?? 'UNKNOWN', e?.message ?? 'The store is not responding. Please try again.', e?.fields);
  }
  return data as T;
}
export const api = {
  get: <T>(p: string) => call<T>('GET', p),
  post: <T>(p: string, b: unknown = {}) => call<T>('POST', p, b),
  put: <T>(p: string, b: unknown = {}) => call<T>('PUT', p, b),
  patch: <T>(p: string, b: unknown) => call<T>('PATCH', p, b),
  del: <T = void>(p: string) => call<T>('DELETE', p),
};
export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
export const query = (params: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') s.set(k, String(v));
  return s.size ? `?${s}` : '';
};
