import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/routes/router';
import { AuthProvider } from '@/store/auth_store';
import { CompanyScopeProvider } from '@/store/company_scope_store';
import { ToastProvider } from '@/components/toast';
import { configureApiHandlers } from '@/api';
import { useAuth } from '@/hooks/use_auth';
import { useToast } from '@/components/toast';
import { useEffect } from 'react';
import '@/styles/global.css';

/** Wires global API error behaviour (401 purge, 403 toast) exactly once. */
function ApiHandlerBridge() {
  const { logout } = useAuth();
  const toast = useToast();

  useEffect(() => {
    configureApiHandlers({
      onUnauthorized: () => {
        void logout();
      },
      onForbidden: (message) => {
        toast.warning(message);
      },
    });
  }, [logout, toast]);

  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <ApiHandlerBridge />
        <CompanyScopeProvider>
          <RouterProvider router={router} />
        </CompanyScopeProvider>
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
