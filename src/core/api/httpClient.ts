import { apiConfig } from './apiConfig';

export class ApiError extends Error {
  /**
   * `code` survives Redux Toolkit's error serialization (action.error.code),
   * which lets the app layer react to e.g. HTTP 401 in one central place.
   */
  public readonly code: string;

  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = `HTTP_${status}`;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** True for the error thrown by fetch() when its AbortSignal fires. */
export function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError';
}

async function request<T>(method: Method, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiConfig.authToken) headers.Authorization = `Bearer ${apiConfig.authToken}`;
  if (apiConfig.simulateErrors) headers['X-Simulate-Error'] = '1';

  let response: Response;
  try {
    response = await fetch(`${apiConfig.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      // A cancelled request (the user typed further, left the page, opened
      // another athlete) is aborted in the browser, not only ignored.
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('Network error: the server is unreachable', 0);
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string };
      if (data.message) message = data.message;
    } catch {
      /* response without JSON body */
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return null as T;
  return (await response.json()) as T;
}

/** Single entry point for all REST calls (data-access layer). */
export const httpClient = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
};

/** Converts any thrown value into a user-facing message. */
export function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'You do not have permission to see this data.';
  }
  if (error instanceof Error) return error.message;
  return 'Unexpected error';
}

/** Serializable error shape for rejectWithValue(). */
export interface ApiErrorInfo {
  message: string;
  status: number;
}

export function toErrorInfo(error: unknown): ApiErrorInfo {
  return { message: toErrorMessage(error), status: error instanceof ApiError ? error.status : 0 };
}

/** Query string from an object; empty values are left out. */
export function toQueryString(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
