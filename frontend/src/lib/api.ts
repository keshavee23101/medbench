// Small fetch wrapper: adds the access token, refreshes it once on 401, and turns errors into ApiError.
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api/v1";
const KEY = "medbench.tokens";

type Tokens = { access_token: string; refresh_token: string };

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;
  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export const tokens = {
  get(): Tokens | null {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  },
  set(t: Tokens | null) {
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  },
};

async function parseError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const d of detail as { loc?: (string | number)[]; msg?: string }[]) {
      const field = String(d.loc?.[d.loc.length - 1] ?? "");
      if (field) fieldErrors[field] = (d.msg ?? "Invalid value").replace(/^Value error, /, "");
    }
    return new ApiError(res.status, "Some values were rejected. Check the highlighted fields.", fieldErrors);
  }
  if (typeof detail === "string") return new ApiError(res.status, detail);
  if (res.status >= 500) return new ApiError(res.status, "The server is unavailable. Please try again later.");
  return new ApiError(res.status, `Request failed (${res.status})`);
}

async function refresh(): Promise<boolean> {
  const t = tokens.get();
  if (!t) return false;
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: t.refresh_token }),
  });
  if (!res.ok) {
    tokens.set(null);
    return false;
  }
  tokens.set(await res.json());
  return true;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  const t = tokens.get();
  if (t) headers.set("Authorization", `Bearer ${t.access_token}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers, body });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection.");
  }
  if (res.status === 401 && retry && t && (await refresh())) return api<T>(path, init, false);
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
