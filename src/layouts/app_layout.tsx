import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/use_auth';
import { usePermissions } from '@/hooks/use_permissions';
import { NAV_GROUPS } from '@/config/navigation';
import { VioletProLogo } from '@/components/violet_pro_logo';
import { CompanySelector } from '@/components/company_selector';
import { STORAGE_KEYS } from '@/config/constants';

/**
 * Application shell — official VioletPro brand identity.
 * Navy topbar flush at the viewport top (hamburger, logo, company switcher,
 * profile pill), and a navy sidebar with yellow active indicators that
 * collapses to centered icons. Logout lives in the sidebar footer, and an
 * off-canvas drawer with backdrop handles mobile (< md).
 */
export function AppLayout() {
  const { user, logout } = useAuth();
  const { hasPermission } = usePermissions();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => {
    const raw = localStorage.getItem(STORAGE_KEYS.sidebarCollapsed);
    return raw === '1';
  });
  // Off-canvas drawer state, used below md (768px) only.
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, collapsed ? '1' : '0');
  }, [collapsed]);

  const toggleSidebar = () => {
    if (window.matchMedia('(max-width: 767px)').matches) {
      setMobileOpen((open) => !open);
    } else {
      setCollapsed((c) => !c);
    }
  };

  // Permission-gated nav: an item is visible when its permission is held
  // (empty permission = always visible, e.g. Dashboard). Resolution — including
  // the super-admin bypass — lives in usePermissions(), the single source of truth.
  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const avatar = (user?.username ?? '?').slice(0, 2).toUpperCase();

  return (
    <div className={`vp-shell ${collapsed ? 'vp-collapsed' : ''} ${mobileOpen ? 'vp-mobile-open' : ''}`}>
      <header className="vp-header-stack">
        {/* Navy topbar — flush at the top of the viewport (legacy parity) */}
        <div className="vp-topbar">
          <button
            type="button"
            className="vp-hamburger"
            onClick={toggleSidebar}
            aria-label={mobileOpen ? 'Close menu' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed || mobileOpen}
          >
            ☰
          </button>

          <VioletProLogo size={34} variant="light" showWordmark showTagline />

          <div className="vp-topbar-right">
            <CompanySelector />

            <div className="vp-profile" title={user?.email}>
              <span className="vp-avatar" aria-hidden="true">{avatar}</span>
              <span className="vp-profile-name">{user?.username}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile drawer backdrop (below md only) */}
      {mobileOpen && (
        <div
          className="vp-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className="vp-sidebar" aria-label="Main navigation">
        <nav className="vp-sidebar-nav vp-sidebar-scrollbar">
          {visibleGroups.map((group) => (
            <div key={group.heading} className="vp-nav-group">
              <h3 className="vp-nav-heading">{group.heading}</h3>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `vp-nav-link ${isActive ? 'vp-nav-active' : ''}`
                  }
                  title={item.label}
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="vp-nav-icon">{item.icon}</span>
                  <span className="vp-nav-label">{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="vp-sidebar-footer">
          <button
            type="button"
            className="vp-btn vp-btn-logout"
            onClick={async () => {
              await logout();
              navigate('/login', { replace: true });
            }}
          >
            <span className="vp-nav-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
            <span className="vp-nav-label">Logout</span>
          </button>
        </div>
      </aside>

      <main className="vp-content">
        <Outlet />
      </main>
    </div>
  );
}
