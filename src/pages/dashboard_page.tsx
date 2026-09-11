import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/use_auth';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { api } from '@/api';
import type { CompanyInfo, Impact, Service, User } from '@/types/api';
import { DataTable, type Column } from '@/components/data_table';
import {
  QuickCreateModal,
  QUICK_ACTIONS,
  type QuickCreateKind,
} from '@/features/dashboard/quick_create_modal';

interface DashboardStats {
  companyInfo: CompanyInfo[];
  users: User[];
  services: Service[];
  impacts: Impact[];
}

/**
 * Dashboard — legacy parity (MIGRATION-MATRIX §4.3): 4 stat cards (derived
 * from index lengths — responses are already tenant-scoped), Latest Company
 * Info table (top 4), and permission-gated Quick Actions. The Quick Actions
 * open inline create-modals (gated on the matching `add <module>` permission)
 * exactly like the legacy dashboard, and refetch the stats after a create —
 * not navigation to the view-gated module page.
 *
 * Legacy index.php parity: every stat re-fetches with ?company_id= when the
 * global company selector changes (dashboard.*Filter / *UserFilter).
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const { selectedCompanyId } = useCompanyScope();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeQuickCreate, setActiveQuickCreate] = useState<QuickCreateKind | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // listAll: stat cards need totals across ALL rows, not one page.
      const [companyInfo, users, services, impacts] = await Promise.all([
        api.companyInfo.listAll(selectedCompanyId),
        api.users.listAll(selectedCompanyId).catch(() => [] as User[]),
        api.services.listAll(selectedCompanyId),
        api.impacts.listAll(selectedCompanyId),
      ]);
      setStats({ companyInfo, users, services, impacts });
    } catch {
      setError('Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [selectedCompanyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const latestSites = (stats?.companyInfo ?? [])
    .slice()
    .sort((a, b) => b.companiesInfo_id - a.companiesInfo_id)
    .slice(0, 4);

  const siteName = (site: CompanyInfo) =>
    site.company_name +
    (site.companies?.[0] ? ` — ${site.companies[0].name}` : '');

  const columns: Column<CompanyInfo>[] = [
    {
      key: 'company_name',
      header: 'Company Info',
      render: (row) => row.company_name,
      sortValue: (row) => row.company_name,
      searchValue: (row) => siteName(row),
    },
    {
      key: 'company',
      header: 'Company',
      render: (row) => row.companies?.[0]?.name ?? '—',
      searchValue: (row) => row.companies?.[0]?.name ?? '',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.status ? (
          <span className="vp-badge vp-badge-active">Active</span>
        ) : (
          <span className="vp-badge vp-badge-inactive">Inactive</span>
        ),
      sortValue: (row) => (row.status ? 1 : 0),
    },
  ];

  const allowedActions = QUICK_ACTIONS.filter((a) => hasPermission(a.permission));

  if (error) {
    return (
      <div className="vp-page">
        <div className="vp-error-state">
          <p>{error}</p>
          <button type="button" className="vp-btn vp-btn-ghost" onClick={() => void load()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="vp-page">
      <div className="vp-banner vp-banner-info">
        Welcome back, <strong>{user?.username}</strong>
      </div>

      <div className="vp-stats-grid">
        <div className="vp-card vp-stat-card">
          <div className="vp-stat-label">Total Companies Info</div>
          <div className="vp-stat-value">{loading ? '…' : stats?.companyInfo.length ?? 0}</div>
        </div>
        <div className="vp-card vp-stat-card">
          <div className="vp-stat-label">Total Users</div>
          <div className="vp-stat-value">{loading ? '…' : stats?.users.length ?? 0}</div>
        </div>
        <div className="vp-card vp-stat-card">
          <div className="vp-stat-label">Total Services</div>
          <div className="vp-stat-value">{loading ? '…' : stats?.services.length ?? 0}</div>
        </div>
        <div className="vp-card vp-stat-card">
          <div className="vp-stat-label">Total Impacts</div>
          <div className="vp-stat-value">{loading ? '…' : stats?.impacts.length ?? 0}</div>
        </div>
      </div>

      <div className="vp-two-col">
        <div>
          <h2 className="vp-page-title" style={{ fontSize: 17, marginBottom: 10 }}>
            Latest Companies Info
          </h2>
          <DataTable
            columns={columns}
            rows={latestSites}
            rowKey={(row) => row.companiesInfo_id}
            loading={loading}
            emptyMessage="No company info yet."
            pageSize={4}
            showRowNumbers
          />
        </div>

        <div>
          <h2 className="vp-page-title" style={{ fontSize: 17, marginBottom: 10 }}>
            Quick Actions
          </h2>
          <div className="vp-card">
            {allowedActions.length === 0 && (
              <p className="vp-hint">No quick actions available for your role.</p>
            )}
            <div className="vp-quick-actions">
              {allowedActions.map((action) => (
                <button
                  key={action.kind}
                  type="button"
                  className="vp-btn vp-btn-primary"
                  onClick={() => setActiveQuickCreate(action.kind)}
                >
                  {action.label}
                </button>
              ))}
            </div>
            <p className="vp-hint" style={{ marginTop: 10 }}>
              Quick actions open a create form — you must hold the matching
              <code> add </code> permission to use one.
            </p>
          </div>
        </div>
      </div>

      {activeQuickCreate && (
        <QuickCreateModal
          kind={activeQuickCreate}
          open
          onClose={() => setActiveQuickCreate(null)}
          onCreated={load}
        />
      )}
    </div>
  );
}
