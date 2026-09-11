import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/hooks/use_auth';
import { usePermissions } from '@/hooks/use_permissions';
import { ROUTE_PATHS } from '@/config/constants';

/** Blocks unauthenticated access; no-flicker guard during bootstrap. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, token, bootstrapped } = useAuth();

  if (!bootstrapped) {
    return <div className="vp-boot-screen" aria-busy="true">Loading…</div>;
  }

  if (!token || !user) {
    return <Navigate to={ROUTE_PATHS.login} replace />;
  }

  return <>{children}</>;
}

/** Blocks navigation without a permission; renders the 403 screen. */
export function RequirePermission({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const { hasPermission } = usePermissions();

  if (!hasPermission(permission)) {
    return (
      <div className="vp-page">
        <div className="vp-access-denied">
          <h1>403</h1>
          <p>Access denied.</p>
          <p className="vp-hint">
            You are missing the <code>{permission}</code> permission.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
