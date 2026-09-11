import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { LoginResponse, MeResponse, UserType } from '@/types/api';
import { STORAGE_KEYS } from '@/config/constants';
import { api } from '@/api';

/** Normalized user — one consistent shape regardless of source endpoint. */
export interface NormalizedUser {
  id: number;
  username: string;
  email: string;
  user_type: UserType;
  permissions: string[];
  companies: { id: number; name: string }[];
}

export interface AuthContextValue {
  user: NormalizedUser | null;
  token: string | null;
  bootstrapped: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeFromLogin(response: LoginResponse): NormalizedUser {
  return {
    id: response.user.id,
    username: response.user.username,
    email: response.user.email,
    user_type: response.user.role,
    permissions: response.user.permissions,
    companies: response.user.companies,
  };
}

function normalizeFromMe(me: MeResponse): NormalizedUser {
  return {
    id: me.users_id,
    username: me.username,
    email: me.email,
    user_type: me.user_type,
    permissions: (me.permissions ?? []).map((p) => p.permissions_name),
    companies: (me.companies ?? []).map((c) => ({
      id: c.company_id,
      name: c.name,
    })),
  };
}

function purgeStorage(): void {
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
  localStorage.removeItem(STORAGE_KEYS.selectedCompanyId);
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.token),
  );
  const [user, setUser] = useState<NormalizedUser | null>(() =>
    readJson<NormalizedUser>(STORAGE_KEYS.user),
  );
  const [bootstrapped, setBootstrapped] = useState(false);

  // 401 handler — shared by api client & bootstrap. Never throws.
  const handleUnauthorized = useCallback(() => {
    purgeStorage();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    // No circular dependency: the api barrel never imports this store.
    let cancelled = false;
    (async () => {
      const savedToken = localStorage.getItem(STORAGE_KEYS.token);
      if (!savedToken) {
        setBootstrapped(true);
        return;
      }
      try {
        const me = await api.me();
        if (!cancelled) {
          setUser(normalizeFromMe(me));
          setBootstrapped(true);
        }
      } catch {
        if (!cancelled) {
          handleUnauthorized();
          setBootstrapped(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handleUnauthorized]);

  const login = useCallback(async (username: string, password: string) => {
    const response = await api.login(username, password);
    const normalized = normalizeFromLogin(response);

    localStorage.setItem(STORAGE_KEYS.token, response.token);
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(normalized));

    setToken(response.token);
    setUser(normalized);
  }, []);

  // GUARD 3 — logout re-entrancy + token check. Calling /api/logout with
  // an already-dead token 401s; before the interceptor guards existed that
  // re-triggered the 401 handler and produced an endless logout loop.
  const logoutInFlightRef = useRef(false);

  const logout = useCallback(async () => {
    const hasToken = Boolean(localStorage.getItem(STORAGE_KEYS.token));

    if (hasToken && !logoutInFlightRef.current) {
      logoutInFlightRef.current = true;
      try {
        await api.logout();
      } catch {
        // Local-first: state clears even if the API call fails.
      } finally {
        logoutInFlightRef.current = false;
      }
    }

    handleUnauthorized();
  }, [handleUnauthorized]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, bootstrapped, login, logout }),
    [user, token, bootstrapped, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// NOTE: the public accessor is `useAuth` in src/hooks/use_auth.ts — the
// single, canonical consumer hook. AuthContext is exported only so that
// hook can read it; components use useAuth(), not a second accessor.
