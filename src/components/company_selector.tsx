import { useCompanyScope } from '@/store/company_scope_store';

/**
 * Top-bar company selector — legacy nav.php parity.
 *
 * Platform admins (super admin / admin employee) get the full "All
 * Companies" + every-company list and switching updates the global scope
 * (every mounted module re-fetches). Company-scoped roles see their own
 * company name in a disabled control — they cannot change scope.
 */
export function CompanySelector() {
  const { companies, selectedCompanyId, setCompanyId, isLocked, loading } = useCompanyScope();

  return (
    <label className="vp-company-switcher">
      <span className="visually-hidden">Filter by company</span>
      <select
        value={selectedCompanyId === 'all' ? 'all' : String(selectedCompanyId)}
        onChange={(e) =>
          setCompanyId(e.target.value === 'all' ? 'all' : Number(e.target.value))
        }
        disabled={isLocked}
        aria-label={isLocked ? 'Company (locked to your company)' : 'Company switcher'}
        title={
          isLocked
            ? 'Your account is scoped to your company.'
            : 'Filter dashboard data by company.'
        }
      >
        <option value="all">
          {loading && companies.length === 0 ? 'Loading…' : 'All Companies'}
        </option>
        {companies.map((company) => (
          <option key={company.company_id} value={company.company_id}>
            {company.name}
          </option>
        ))}
      </select>
    </label>
  );
}
