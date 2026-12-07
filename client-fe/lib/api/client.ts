import { parseApiError, ApiError } from "./errors";
import type { ApiSuccess } from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";

export function getApiBaseUrl(): string {
  return API_BASE_URL.replace(/\/$/, "");
}

export function getOAuthStartUrl(
  provider: "google" | "facebook",
  app: "admin" | "client" = "client",
): string {
  const url = new URL(`${getApiBaseUrl()}/auth/${provider}`);
  url.searchParams.set("app", app);
  return url.toString();
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  /** When false, skip one automatic refresh+retry on 401. Default true. */
  retryOnUnauthorized?: boolean;
};

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, signal, retryOnUnauthorized = true } = options;
  const headers: HeadersInit = {
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    credentials: "include",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (response.status === 401 && retryOnUnauthorized && path !== "/auth/refresh") {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, retryOnUnauthorized: false });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    throw parseApiError(response.status, parsed);
  }

  if (
    parsed !== null &&
    typeof parsed === "object" &&
    "data" in parsed &&
    "meta" in parsed
  ) {
    return (parsed as ApiSuccess<T>).data;
  }

  return parsed as T;
}

export type PaginationMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

/** Like apiRequest, but preserves pagination meta from the Nest envelope. */
export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: PaginationMeta | null }> {
  const { method = "GET", body, signal, retryOnUnauthorized = true } = options;
  const headers: HeadersInit = {
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    credentials: "include",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (response.status === 401 && retryOnUnauthorized && path !== "/auth/refresh") {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiRequestWithMeta<T>(path, {
        ...options,
        retryOnUnauthorized: false,
      });
    }
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    throw parseApiError(response.status, parsed);
  }

  if (
    parsed !== null &&
    typeof parsed === "object" &&
    "data" in parsed &&
    "meta" in parsed
  ) {
    const envelope = parsed as ApiSuccess<T> & { meta: PaginationMeta | null };
    return { data: envelope.data, meta: envelope.meta };
  }

  return { data: parsed as T, meta: null };
}

export async function apiRequestSafe<T>(
  path: string,
  options?: RequestOptions,
): Promise<{ data: T | null; error: ApiError | null }> {
  try {
    const data = await apiRequest<T>(path, options);
    return { data, error: null };
  } catch (error) {
    if (error instanceof ApiError) {
      return { data: null, error };
    }
    return {
      data: null,
      error: new ApiError({
        status: 0,
        code: "NETWORK_ERROR",
        message: "Unable to reach the server. Please try again.",
      }),
    };
  }
}
