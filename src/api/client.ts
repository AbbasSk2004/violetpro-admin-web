import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiErrorPayload } from '@/types/api';
import { STORAGE_KEYS } from '@/config/constants';

export interface NormalizedApiError {
  status: number;
  /** Form-level message (business rule, auth, generic). */
  message: string;
  /** Field-level validation errors, keyed by request field name. */
  fieldErrors: Record<string, string>;
}

/** Global company-selector value: a concrete company id, or 'all'. */
export type CompanyScopeValue = number | 'all';

/**
 * Query params for the global company filter (legacy changeCompany.php
 * session semantics): 'all' / undefined omit the parameter so the backend
 * applies no extra filtering beyond the caller's role scoping.
 */
export function companyScopeParams(
  companyId?: CompanyScopeValue,
): { company_id: number } | undefined {
  return companyId !== undefined && companyId !== 'all'
    ? { company_id: companyId }
    : undefined;
}

/** Pagination query params for paginated index calls. */
export interface PaginationParams {
  page?: number;
  perPage?: number;
}

/** Link-status filter for shared pool modules (About/Services/Impacts). */
export type LinkStatusValue = 'linked' | 'unlinked' | 'all';

/**
 * Merge the company-scope param with server-side pagination params
 * (?company_id=46&page=1&per_page=10) into one query-param object.
 * link_status is only sent by pool-module list calls.
 */
export function listParams(
  companyId?: CompanyScopeValue,
  pagination?: PaginationParams,
  linkStatus?: LinkStatusValue,
): Record<string, number | string> | undefined {
  const params: Record<string, number | string> = {};
  const scope = companyScopeParams(companyId);
  if (scope) params.company_id = scope.company_id;
  if (pagination?.page !== undefined) params.page = pagination.page;
  if (pagination?.perPage !== undefined) params.per_page = pagination.perPage;
  if (linkStatus) params.link_status = linkStatus;
  return Object.keys(params).length > 0 ? params : undefined;
}

/**
 * Single shared transport for the whole API surface. Domain modules
 * (api/*.ts) import this instance — they never create their own Axios
 * client, so the base URL, Authorization header, interceptors and error
 * normalisation all live in exactly one place.
 */
export const apiClient: AxiosInstance = createApiClient(
  () => unauthorizedHandler(),
  (message) => forbiddenHandler(message),
);

let forbiddenHandler: (message: string) => void = () => {};
let unauthorizedHandler: () => void = () => {};

/** Wire the auth/forbidden side effects (401 purge, 403 toast) exactly once. */
export function configureApiHandlers(handlers: {
  onUnauthorized: () => void;
  onForbidden: (message: string) => void;
}): void {
  unauthorizedHandler = handlers.onUnauthorized;
  forbiddenHandler = handlers.onForbidden;
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 0;
    const payload = (error.response?.data ?? {}) as ApiErrorPayload;

    let message = payload.message ?? 'Something went wrong. Please try again.';

    if (status === 0 || !error.response) {
      message = 'Cannot reach the server. Check your connection.';
    } else if (status === 429) {
      message = 'Too many requests. Please wait a moment and try again.';
    } else if (status === 403) {
      message = payload.message ?? 'Access denied.';
    } else if (status === 404) {
      message = payload.message ?? 'Resource not found.';
    }

    const fieldErrors: Record<string, string> = {};
    if (payload.errors) {
      for (const [field, messages] of Object.entries(payload.errors)) {
        if (messages?.length) fieldErrors[field] = messages[0];
      }
    }

    return { status, message, fieldErrors };
  }

  return { status: 0, message: 'Unexpected error.', fieldErrors: {} };
}

export function createApiClient(
  onUnauthorized: () => void,
  onForbidden: (message: string) => void,
): AxiosInstance {
  const client = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL as string,
    timeout: 20000,
    headers: { Accept: 'application/json' },
  });

  client.interceptors.request.use((config) => {
    const token = localStorage.getItem(STORAGE_KEYS.token);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      const status = error.response?.status;
      const url: string = error.config?.url ?? '';

      if (status === 401) {
        // GUARD 1 — auth-lifecycle endpoints must never re-enter the
        // global 401 flow: a 401 from /logout (dead token) would recurse
        // logout → 401 → handler → logout → … in an endless chain.
        const isAuthLifecycle = url === '/login' || url === '/logout';
        // GUARD 2 — once the token has been purged, further 401s are
        // stale in-flight requests: nothing left to handle.
        const hasSession = Boolean(localStorage.getItem(STORAGE_KEYS.token));

        if (!isAuthLifecycle && hasSession) {
          onUnauthorized();
        }
      } else if (status === 403) {
        const payload = (error.response?.data ?? {}) as ApiErrorPayload;
        onForbidden(payload.message ?? 'Access denied.');
      }

      return Promise.reject(error);
    },
  );

  return client;
}
