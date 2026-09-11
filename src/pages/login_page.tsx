import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/use_auth';
import { useToast } from '@/components/toast';
import { FormField } from '@/components/form_field';
import { normalizeApiError } from '@/api/client';
import { ROUTE_PATHS } from '@/config/constants';

export default function LoginPage() {
  const { login, user, token } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (token && user) {
    return <Navigate to={ROUTE_PATHS.dashboard} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      await login(username, password);
      toast.success('Login successfully');
      navigate(ROUTE_PATHS.dashboard, { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      // Credentials/deactivated errors land on the username field (422).
      if (normalized.fieldErrors.username) {
        setFieldErrors(normalized.fieldErrors);
      } else {
        setFormError(normalized.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="vp-login-page">
      <div className="vp-login-brand">
        <img
          src="/assets/legacy/logo.png"
          alt="VioletPro"
          className="vp-login-logo"
          draggable={false}
        />
        <p className="vp-login-tagline">Designed To Last</p>
        <p className="vp-login-sub-tagline">
          Company administration console — users, companies, content and
          communication, in one place.
        </p>
      </div>

      <div className="vp-login-form-side">
        <form className="vp-login-card" onSubmit={handleSubmit} noValidate>
          <h1 className="vp-login-title">Welcome back</h1>
          <p className="vp-login-sub">Sign in with your username and password.</p>

          {formError && (
            <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
          )}

          <FormField
            label="Username"
            required
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            error={fieldErrors.username}
            disabled={submitting}
          />

          <FormField
            label="Password"
            required
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            disabled={submitting}
          />

          <button
            type="submit"
            className="vp-btn vp-btn-gold"
            style={{ width: '100%', justifyContent: 'center', marginTop: 6 }}
            disabled={submitting || !username || !password}
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
