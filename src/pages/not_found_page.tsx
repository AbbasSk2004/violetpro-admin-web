import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '@/config/constants';

/**
 * Real 404 — rendered inside the authenticated AppLayout so the sidebar and
 * company switcher stay available. Replaces the previous wildcard redirect
 * to the dashboard (which silently swallowed mistyped URLs). A link back to
 * the dashboard is the only way out; there is no redirect loop.
 */
export default function NotFoundPage() {
  return (
    <div className="vp-page">
      <div className="vp-access-denied">
        <h1>404</h1>
        <p>Page not found.</p>
        <p className="vp-hint">
          The page you were looking for does not exist or was moved.
        </p>
        <Link to={ROUTE_PATHS.dashboard} replace className="vp-btn vp-btn-primary">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
