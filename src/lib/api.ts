import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiError } from '../types';

const rawBase = import.meta.env.VITE_API_BASE_URL || '/api';
// In production, always call the SAME ORIGIN (/api) so the auth refresh cookie stays
// first-party and the session survives refreshes (no more auto-logout). A full backend
// URL (http/https) set in the build is intentionally ignored in prod and routed through
// the same-origin proxy (functions/api/[[path]].js), which forwards to BACKEND_URL.
// In local dev a full URL is still honoured so you can point at a local backend.
const BASE_URL = import.meta.env.PROD && /^https?:\/\//i.test(rawBase) ? '/api' : rawBase;

/** In-memory access token. Kept out of localStorage to reduce XSS token theft risk. */
let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const getAccessToken = () => accessToken;

export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true, // send the httpOnly refresh cookie
  // CSRF defense: a custom header the browser won't attach to cross-site requests.
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// ---- Transparent refresh-on-401 with request queueing ----
let isRefreshing = false;
// `token` is null when the session is really over (401/403); `transient` means the refresh call
// failed for another reason (network blip, server restarting, 429, 5xx) — NOT a reason to log out.
type RefreshResult = { token: string | null; transient?: boolean };
let waiters: ((r: RefreshResult) => void)[] = [];

function onRefreshed(r: RefreshResult) {
  waiters.forEach((cb) => cb(r));
  waiters = [];
}

/** Callback invoked when the session cannot be recovered (forces logout in the store). */
let onSessionExpired: (() => void) | null = null;
export const setSessionExpiredHandler = (fn: () => void) => {
  onSessionExpired = fn;
};

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;

    const isAuthEndpoint =
      original?.url?.includes('/auth/login') || original?.url?.includes('/auth/refresh');

    if (status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true;
      const { token, transient } = await refreshAccessToken();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
      // Only log out when the backend actually says the session is invalid.
      if (!transient) onSessionExpired?.();
    }

    return Promise.reject(normaliseError(error));
  },
);

async function refreshAccessToken(): Promise<RefreshResult> {
  if (isRefreshing) {
    return new Promise((resolve) => waiters.push(resolve));
  }
  isRefreshing = true;
  try {
    const res = await axios.post(
      `${BASE_URL}/auth/refresh`,
      {},
      { withCredentials: true, headers: { 'X-Requested-With': 'XMLHttpRequest' } },
    );
    const token: string = res.data?.data?.accessToken;
    setAccessToken(token);
    onRefreshed({ token });
    return { token };
  } catch (e) {
    const status = (e as AxiosError)?.response?.status;
    const transient = status !== 401 && status !== 403;
    if (!transient) setAccessToken(null);
    onRefreshed({ token: null, transient });
    return { token: null, transient };
  } finally {
    isRefreshing = false;
  }
}

/** Converts any axios error into a stable, user-friendly ApiError. */
// Plain-language messages so users never see developer jargon, codes or raw server text.
const FRIENDLY_BY_CODE: Record<string, string> = {
  VALIDATION_ERROR: 'Some information looks incorrect or is missing. Please check your details and try again.',
  INVALID_ID: "We couldn't find what you were looking for.",
  INVALID_VALUE: 'Some information looks incorrect. Please check your details and try again.',
  DUPLICATE: 'This already exists. Please use a different value.',
  INTERNAL_ERROR: 'Something went wrong on our side. Please try again in a moment.',
  PAYLOAD_TOO_LARGE: 'The file is too large. Please upload a smaller file (up to 8 MB each).',
  RATE_LIMITED: 'Too many attempts. Please wait a minute and try again.',
  NETWORK: "We couldn't connect to the server. Check your internet connection and try again.",
};

const FRIENDLY_BY_STATUS: Record<number, string> = {
  400: 'Some information looks incorrect. Please check your details and try again.',
  401: 'Your session has expired. Please sign in again.',
  403: "You don't have permission to do this.",
  404: "We couldn't find what you were looking for.",
  408: 'The request took too long. Please try again.',
  409: 'This conflicts with existing information. Please review and try again.',
  413: 'The file is too large. Please upload a smaller file.',
  422: 'Some information looks incorrect or is missing. Please check your details and try again.',
  429: 'Too many attempts. Please wait a minute and try again.',
  500: 'Something went wrong on our side. Please try again in a moment.',
  502: 'The server is temporarily unavailable. Please try again shortly.',
  503: 'The server is temporarily unavailable. Please try again shortly.',
  504: 'The server took too long to respond. Please try again.',
};

/** A message that would confuse a non-technical user (raw codes, field names, stack/DB text). */
function looksTechnical(msg: string): boolean {
  const m = msg.trim();
  if (!m) return true;
  if (/^[A-Z0-9_]+$/.test(m)) return true; // RAW_ERROR_CODE
  if (/["{}<>]|::|undefined|\bnull\b|\bexception\b|stack|ECONN|ETIMEDOUT|Cast to|ObjectId|Mongo|axios|\$/i.test(m)) return true;
  if (/^(error|bad request|unauthorized|forbidden|not found|internal server error|validation failed)\.?$/i.test(m)) return true;
  return false;
}

/** Choose the friendliest message: a controlled one for technical codes, a genuine backend message if it's user-facing, else a status default. */
function friendlyMessage(status: number, code: string, backendMsg?: string): string {
  if (FRIENDLY_BY_CODE[code]) return FRIENDLY_BY_CODE[code];
  if (backendMsg && !looksTechnical(backendMsg)) return backendMsg;
  if (FRIENDLY_BY_STATUS[status]) return FRIENDLY_BY_STATUS[status];
  return 'Something went wrong. Please try again.';
}

export function normaliseError(error: unknown): ApiError {
  // Axios errors FIRST — extract our { error: { code, message, fields } } envelope.
  // (Must come before the pass-through check: modern AxiosError also has code/message/status.)
  if (axios.isAxiosError(error)) {
    const resp = error.response;
    if (resp?.data?.error) {
      const code = resp.data.error.code ?? 'ERROR';
      return {
        code,
        message: friendlyMessage(resp.status, code, resp.data.error.message),
        fields: resp.data.error.fields,
        status: resp.status,
      };
    }
    if (error.code === 'ERR_NETWORK') {
      return { code: 'NETWORK', message: FRIENDLY_BY_CODE.NETWORK, status: 0 };
    }
    return { code: error.code ?? 'ERROR', message: friendlyMessage(resp?.status ?? 0, error.code ?? 'ERROR'), status: resp?.status ?? 0 };
  }
  // An already-normalised ApiError (e.g. re-passed by a caller): return it unchanged.
  if (
    typeof error === 'object' &&
    error !== null &&
    !(error as { isAxiosError?: boolean }).isAxiosError &&
    typeof (error as ApiError).code === 'string' &&
    typeof (error as ApiError).message === 'string' &&
    typeof (error as ApiError).status === 'number'
  ) {
    return error as ApiError;
  }
  return { code: 'UNKNOWN', message: 'An unexpected error occurred. Please try again.', status: 0 };
}
