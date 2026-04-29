import type { ApiError } from '../types';

export class HttpError extends Error {
  status: number;
  payload: ApiError | null;

  constructor(status: number, message: string, payload: ApiError | null) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.payload = payload;
  }
}

async function parseError(res: Response): Promise<ApiError | null> {
  try {
    return (await res.json()) as ApiError;
  } catch {
    return null;
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const payload = await parseError(res);
    const detail = payload?.message || res.statusText || `HTTP ${res.status}`;
    throw new HttpError(res.status, detail, payload);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

type QueryValue = string | number | boolean | undefined;

export function buildQuery(params: Record<string, QueryValue> | object): string {
  const entries = Object.entries(params as Record<string, QueryValue>).filter(
    ([, v]) => v !== undefined && v !== '',
  );
  if (entries.length === 0) return '';
  const usp = new URLSearchParams();
  for (const [k, v] of entries) usp.set(k, String(v));
  return `?${usp.toString()}`;
}
