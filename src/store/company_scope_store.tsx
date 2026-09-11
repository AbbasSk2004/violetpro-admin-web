import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/hooks/use_auth';
import { api } from '@/api';
import type { Company, CompanyInfo } from '@/types/api';
import { STORAGE_KEYS } from '@/config/constants';
import type { CompanyScopeValue } from '@/api/client';

export type SelectedCompanyId = CompanyScopeValue;

interface CompanyScopeContextValue {
  companies: Company[];
  /** Sites the current user can see (tenant-scoped by the API). */
  sites: CompanyInfo[];
  selectedCompanyId: SelectedCompanyId;
  setCompanyId: (id: SelectedCompanyId) => void;
  /**
   * True for company-scoped roles (admin company / employee): the selector
   * locks to their single assigned company and cannot be changed (legacy
   * nav.php only rendered the switcher for platform admins' scope).
   */
  isLocked: boolean;
  /** True while the companies/sites lists are being fetched. */
  loading: boolean;
}

const CompanyScopeContext = createContext<CompanyScopeContextValue | null>(null);

function readStoredCompanyId(): SelectedCompanyId {
  const raw = localStorage.getItem(STORAGE_KEYS.selectedCompanyId);
  return raw === null || raw === 'all' || Number.isNaN(Number(raw)) ? 'all' : Number(raw);
}

function storeCompanyId(id: SelectedCompanyId): void {
  localStorage.setItem(STORAGE_KEYS.selectedCompanyId, id === 'all' ? 'all' : String(id));
}

/**
 * Global company switcher — the React counterpart of the legacy top-nav
 * selector (nav.php + changeCompany.php).
 *
 * - Platform admins (super admin / admin employee) pick between
 *   "All Companies" and any company; the choice is persisted so it
 *   survives sidebar navigation, and every module page re-fetches with
 *   ?company_id=<id> when it changes (server-side filtering — the same
 *   *Filter/*UserFilter semantics the legacy PHP pages applied from the
 *   session value).
 * - Company roles are locked to their assigned company; the selector
 *   renders read-only with their company name.
 */
export function CompanyScopeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [sites, setSites] = useState<CompanyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyIdState] = useState<SelectedCompanyId>(readStoredCompanyId);

  const isLocked = user !== null
    && user.user_type !== 'super admin'
    && user.user_type !== 'admin employee';

  // Company roles are pinned to their assigned company — a stale persisted
  // selection (or none at all) must never widen or narrow their scope.
  const lockedCompanyId: SelectedCompanyId | null = useMemo(() => {
    if (!user || !isLocked) return null;
    return user.companies[0]?.id ?? 'all';
  }, [user, isLocked]);

  const selected = lockedCompanyId ?? selectedCompanyId;

  const setCompanyId = useCallback(
    (id: SelectedCompanyId) => {
      if (isLocked) return; // read-only for company-scoped roles
      setSelectedCompanyIdState(id);
      storeCompanyId(id);
    },
    [isLocked],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user) {
        setCompanies([]);
        setSites([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        // The selector list mirrors legacy nav.php: platform admins see
        // every company; company roles see only their own. Both lists are
        // fetched unscoped — filtering by the selector would hide options.
        // listAll: the selector needs complete arrays, not a page slice.
        const [companyList, siteList] = await Promise.all([
          api.companies.listAll(),
          api.companyInfo.listAll(),
        ]);
        if (!cancelled) {
          setCompanies(companyList);
          setSites(siteList);
        }
      } catch {
        if (!cancelled) {
          setCompanies([]);
          setSites([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const value = useMemo<CompanyScopeContextValue>(
    () => ({
      companies,
      sites,
      selectedCompanyId: selected,
      setCompanyId,
      isLocked,
      loading,
    }),
    [companies, sites, selected, setCompanyId, isLocked, loading],
  );

  return (
    <CompanyScopeContext.Provider value={value}>
      {children}
    </CompanyScopeContext.Provider>
  );
}

export function useCompanyScope(): CompanyScopeContextValue {
  const ctx = useContext(CompanyScopeContext);
  if (!ctx) throw new Error('useCompanyScope must be used within CompanyScopeProvider');
  return ctx;
}
