import { useAuth } from '@/hooks/use_auth';

export interface PermissionApi {
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: readonly string[]) => boolean;
  hasAllPermissions: (permissions: readonly string[]) => boolean;
  isSuperAdmin: () => boolean;
}

/**
 * Frontend permission layer — navigation & button visibility ONLY.
 * The backend is authoritative; these checks mirror User::hasPermission()
 * including the super-admin bypass. (MIGRATION-MATRIX §3.2)
 */
export function usePermissions(): PermissionApi {
  const { user } = useAuth();

  const isSuperAdmin = () => user?.user_type === 'super admin';

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    if (user.user_type === 'super admin') return true;
    return user.permissions.includes(permission);
  };

  const hasAnyPermission = (permissions: readonly string[]): boolean =>
    permissions.some(hasPermission);

  const hasAllPermissions = (permissions: readonly string[]): boolean =>
    permissions.every(hasPermission);

  return { hasPermission, hasAnyPermission, hasAllPermissions, isSuperAdmin };
}
