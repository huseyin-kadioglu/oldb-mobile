import { API_BASE_URL } from '@/src/api/config';
import {
  clearSession,
  getRefreshToken,
  getToken,
  updateTokens,
} from '@/src/storage/secureSession';

export class ApiError extends Error {
  status?: number;
  code?: string;
  data?: unknown;

  constructor(message: string, options?: { status?: number; code?: string; data?: unknown }) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.code = options?.code;
    this.data = options?.data;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Internal: skip silent refresh retry (prevents loops). */
  _retried?: boolean;
};

let onUnauthorized: (() => void) | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong.'
): string {
  if (error instanceof ApiError) {
    if (error.message) return error.message;
  }
  if (error instanceof TypeError) {
    return 'Could not reach the server. Is the backend running?';
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: string }).message ?? '');
    if (message) return message;
  }
  return fallback;
}

function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error instanceof ApiError) return false;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: string }).message ?? '').toLowerCase();
    return (
      message.includes('network') ||
      message.includes('failed to fetch') ||
      message.includes('network request failed')
    );
  }
  return false;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Single-flight refresh. Returns true when a new access token was stored.
 * Transient network failures return false without clearing the session.
 * Auth failures clear the session and notify the unauthorized handler.
 */
export async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  refreshInFlight = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      await clearSession();
      onUnauthorized?.();
      return false;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      const data = await parseBody(response);
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          await clearSession();
          onUnauthorized?.();
        }
        return false;
      }
      const token =
        typeof data === 'object' && data && 'token' in data
          ? String((data as { token: string }).token)
          : '';
      const nextRefresh =
        typeof data === 'object' && data && 'refreshToken' in data
          ? String((data as { refreshToken: string }).refreshToken)
          : '';
      if (!token || !nextRefresh) {
        await clearSession();
        onUnauthorized?.();
        return false;
      }
      await updateTokens(token, nextRefresh);
      return true;
    } catch (error) {
      if (isNetworkError(error)) {
        return false;
      }
      await clearSession();
      onUnauthorized?.();
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, auth = false, signal, headers = {}, _retried } = options;
  const finalHeaders: Record<string, string> = { ...headers };

  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = await getToken();
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      method,
      headers: finalHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    // Transient network — do not clear session / force logout
    throw error instanceof TypeError
      ? error
      : new TypeError(error instanceof Error ? error.message : 'Network request failed');
  }

  const data = await parseBody(response);

  if (response.status === 401 && auth && !_retried) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, _retried: true });
    }
    // refreshSession already cleared session on auth failure; network failure keeps session
    const stillHasToken = !!(await getToken());
    throw new ApiError(
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: string }).message)
        : stillHasToken
          ? 'Could not reach the server. Is the backend running?'
          : 'Unauthorized',
      { status: stillHasToken ? 0 : 401, data }
    );
  }

  if (response.status === 401) {
    // Unauthenticated endpoints (login etc.) — do not wipe an existing session
    throw new ApiError(
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: string }).message)
        : 'Unauthorized',
      { status: 401, data }
    );
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: string }).message)
        : typeof data === 'string' && data.trim()
          ? data
          : `Request failed (${response.status})`;
    throw new ApiError(message, {
      status: response.status,
      code:
        typeof data === 'object' && data && 'code' in data
          ? String((data as { code: string }).code)
          : undefined,
      data,
    });
  }

  return data as T;
}
