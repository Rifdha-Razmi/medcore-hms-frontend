import { API_BASE_URL, ENDPOINTS, USE_MOCK_API } from "@/constants/api";
import { SESSION_COOKIE } from "@/constants/routes";
import { useAuthStore } from "@/store/auth-store";
import type { ApiErrorBody, LoginResponse, Paginated, PaginationMeta } from "@/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  /** internal: skip refresh-on-401 (used by the refresh call itself) */
  skipAuthRefresh?: boolean;
}

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function buildQuery(query?: Query) {
  const params = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      params.set(k, String(v));
    }
  }
  return params;
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.split("=")[1];
}

/** Lightweight, non-sensitive routing hint for middleware.ts (the real session is the httpOnly refresh cookie). */
export function setSessionHint(role: string | null) {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  if (role)
    document.cookie = `${SESSION_COOKIE}=${role}; Path=/; Max-Age=${7 * 86400}; SameSite=Strict${secure}`;
  else document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Strict${secure}`;
}

async function send(
  method: string,
  path: string,
  opts: RequestOptions,
): Promise<{ status: number; body: unknown }> {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (STATE_CHANGING.has(method)) {
    const csrf = readCookie("csrf_token");
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }

  if (USE_MOCK_API) {
    const { handleMockRequest } = await import("@/services/mock/server");
    const body = opts.body === undefined ? undefined : JSON.parse(JSON.stringify(opts.body));
    return handleMockRequest({ method, path, query: buildQuery(opts.query), body, headers });
  }

  const qs = buildQuery(opts.query).toString();
  const isForm = typeof FormData !== "undefined" && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`, {
      method,
      headers,
      credentials: "include", // sends the httpOnly refresh cookie
      body:
        opts.body === undefined
          ? undefined
          : isForm
            ? (opts.body as FormData)
            : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  const contentType = res.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json") ? await res.json() : await res.blob();
  return { status: res.status, body };
}

/* Single-flight refresh so parallel 401s trigger only one /auth/refresh call. */
let refreshPromise: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const { status, body } = await send("POST", ENDPOINTS.auth.refresh, {
          skipAuthRefresh: true,
        });
        if (status >= 400) return null;
        const data = (body as { data: LoginResponse }).data;
        useAuthStore.getState().setSession(data.accessToken, data.user);
        setSessionHint(data.user.role);
        return data.accessToken;
      } catch {
        return null;
      } finally {
        setTimeout(() => (refreshPromise = null), 0);
      }
    })();
  }
  return refreshPromise;
}

function handleSessionExpired() {
  useAuthStore.getState().clear();
  setSessionHint(null);
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.assign(`/login?next=${next}&reason=expired`);
  }
}

async function request<T>(
  method: string,
  path: string,
  opts: RequestOptions = {},
): Promise<{ body: T; status: number }> {
  let { status, body } = await send(method, path, opts);

  if (status === 401 && !opts.skipAuthRefresh) {
    const code = (body as ApiErrorBody)?.error?.code;
    if (code === "TOKEN_EXPIRED" || code === "UNAUTHORIZED") {
      const token = await refreshAccessToken();
      if (token) ({ status, body } = await send(method, path, opts));
      else {
        handleSessionExpired();
        throw new ApiError(
          401,
          "SESSION_EXPIRED",
          "Your session has expired. Please sign in again.",
        );
      }
    }
  }

  if (status >= 400) {
    const err = (body as ApiErrorBody)?.error;
    throw new ApiError(
      status,
      err?.code ?? "UNKNOWN_ERROR",
      err?.message ?? "Request failed.",
      err?.details,
    );
  }
  return { body: body as T, status };
}

/** Unwraps `{ success, data }` envelopes. */
async function call<T>(method: string, path: string, opts?: RequestOptions): Promise<T> {
  const { body } = await request<{ data: T }>(method, path, opts);
  return body.data;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    call<T>("GET", path, { query, signal }),
  post: <T>(path: string, body?: unknown) => call<T>("POST", path, { body }),
  put: <T>(path: string, body?: unknown) => call<T>("PUT", path, { body }),
  patch: <T>(path: string, body?: unknown) => call<T>("PATCH", path, { body }),
  delete: <T>(path: string) => call<T>("DELETE", path),
  /** Paginated list: returns `{ data, meta }`. */
  list: async <T>(path: string, query?: Query, signal?: AbortSignal): Promise<Paginated<T>> => {
    const { body } = await request<{ data: T[]; meta: PaginationMeta }>("GET", path, {
      query,
      signal,
    });
    return { data: body.data, meta: body.meta };
  },
  /** Mutation that also returns the server's message for toasts. */
  mutate: async <T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) => {
    const res = await request<{ data: T; message?: string }>(method, path, { body });
    return { data: res.body.data, message: res.body.message };
  },
  /** Binary download (e.g. prescription PDF). */
  blob: async (path: string) => {
    const { body } = await request<Blob>("GET", path);
    return body;
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
