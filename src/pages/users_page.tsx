import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/hooks/use_auth';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { Modal } from '@/components/modal';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import { FormField, SelectField, CheckField } from '@/components/form_field';
import type { Permission, PaginationMeta, User, UserType } from '@/types/api';
import { USER_TYPE_LABELS } from '@/config/constants';

interface UserFormState {
  username: string;
  email: string;
  password: string;
  user_type: UserType;
  status: boolean;
  companies: number[];
  permissions: number[];
}

const emptyForm: UserFormState = {
  username: '',
  email: '',
  password: '',
  user_type: 'employee',
  status: true,
  companies: [],
  permissions: [],
};

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const { hasPermission } = usePermissions();
  const { companies, selectedCompanyId } = useCompanyScope();
  const toast = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<UserFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Legacy users.php: the LIST honors the company selector
      // (getUsersFilterCompany / getUsersByCompanyFilter). The modal's
      // permission catalog stays unscoped — an admin employee row carries
      // all 50 permissions regardless of the active company filter.
      const result = await api.users.list(selectedCompanyId, { page: currentPage, perPage });
      setUsers(result.data);
      setMeta(result.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [selectedCompanyId, currentPage, perPage]);

  useEffect(() => {
    void load();
  }, [load]);

  // Filter reset: a new company scope invalidates the current page —
  // snap to page 1 before fetching the new scope.
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCompanyId]);

  const actorType = currentUser?.user_type;
  const roleOptions: UserType[] =
    actorType === 'super admin'
      ? ['super admin', 'admin employee', 'admin company', 'employee']
      : actorType === 'admin employee'
        ? ['admin employee', 'admin company', 'employee']
        : ['employee'];

  // Actor tier: platform admins source the full catalog; company roles
  // grant only from their own permissions (backend-enforced, mirrored here).
  const actorIsPlatformAdmin =
    actorType === 'super admin' || actorType === 'admin employee';

  // Permission catalog source: platform admins derive the full catalog
  // from the users index (an admin employee row carries all 50); company
  // roles fetch their own grants once. The catalog fetch is intentionally
  // unpaginated + unscoped — it needs complete rows, not the visible page.
  const [ownPermissions, setOwnPermissions] = useState<Permission[]>([]);
  const [catalogUsers, setCatalogUsers] = useState<User[]>([]);

  useEffect(() => {
    if (!currentUser || actorIsPlatformAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const detail = await api.users.get(currentUser.id);
        if (!cancelled) setOwnPermissions(detail.permissions ?? []);
      } catch {
        // Accordion falls back to its empty-catalog hint.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUser, actorIsPlatformAdmin]);

  useEffect(() => {
    if (!currentUser || !actorIsPlatformAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const all = await api.users.listAll();
        if (!cancelled) setCatalogUsers(all);
      } catch {
        // Catalog falls back to the current page's rows.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUser, actorIsPlatformAdmin]);

  const permissionCatalog = useMemo<Permission[]>(() => {
    if (actorIsPlatformAdmin) {
      const map = new Map<number, Permission>();
      const source = catalogUsers.length > 0 ? catalogUsers : users;
      source.forEach((u) =>
        (u.permissions ?? []).forEach((p) => {
          if (!map.has(p.permissions_id)) {
            map.set(p.permissions_id, {
              permissions_id: p.permissions_id,
              permissions_name: p.permissions_name,
              module_name: (p as Permission & { module_name?: string }).module_name
                ?? p.permissions_name.split(' ').slice(1).join(' '),
            });
          }
        }),
      );
      return [...map.values()].sort((a, b) =>
        a.permissions_name.localeCompare(b.permissions_name),
      );
    }
    return ownPermissions;
  }, [users, catalogUsers, actorIsPlatformAdmin, ownPermissions]);

  // ── Legacy user-creation rules (verified against users.php JS) ──
  // Section visibility is driven by the TARGET user's role, not the actor:
  //   super admin target     → no company section, no permissions section
  //   admin employee target  → permissions only (no company link)
  //   admin company/employee → company link + permissions
  const needsCompanies = (type: UserType) =>
    type === 'admin company' || type === 'employee';
  const targetNeedsCompanies = needsCompanies(form.user_type);
  const targetNeedsPermissions = form.user_type !== 'super admin';

  // Legacy filterAddPermissions(): admin company / employee targets can
  // never be granted add/edit company — those rows are hidden + unchecked.
  const restrictedTargetPermissionNames = new Set<string>(
    targetNeedsCompanies ? ['add company', 'edit company'] : [],
  );

  // Companies the actor may link a new user to (legacy getCompanyByUser):
  // super admin → all registered companies; others → only their own.
  const actorCompanyIds = new Set((currentUser?.companies ?? []).map((c) => c.id));
  const assignableCompanies =
    actorType === 'super admin'
      ? companies
      : companies.filter((c) => actorCompanyIds.has(c.company_id));
  // Legacy single-company auto-link: readonly field instead of a select.
  const autoLinkedCompany =
    actorType !== 'super admin' && assignableCompanies.length === 1
      ? assignableCompanies[0]
      : null;

  // Legacy setDefaultPermissions(): role-change auto-defaults, computed
  // from the passed type (not the stale form state).
  const applyRoleDefaults = (type: UserType, catalog: Permission[]): number[] => {
    if (type === 'super admin' || type === 'employee') return [];
    const restricted = new Set<string>(
      type === 'admin company' ? ['add company', 'edit company'] : [],
    );
    return catalog
      .filter((p) => !restricted.has(p.permissions_name))
      .map((p) => p.permissions_id);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, permissions: applyRoleDefaults(emptyForm.user_type, permissionCatalog) });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = async (target: User) => {
    setEditing(target);
    setFormError(null);
    setFieldErrors({});
    // Fetch full detail to pre-populate pivots (companies + permissions).
    try {
      const detail = await api.users.get(target.users_id);
      setForm({
        username: detail.username,
        email: detail.email,
        password: '',
        user_type: detail.user_type,
        status: detail.status,
        companies: (detail.companies ?? []).map((c) => c.company_id),
        permissions: (detail.permissions ?? []).map((p) => p.permissions_id),
      });
    } catch {
      setForm({
        username: target.username,
        email: target.email,
        password: '',
        user_type: target.user_type,
        status: target.status,
        companies: (target.companies ?? []).map((c) => c.company_id),
        permissions: (target.permissions ?? []).map((p) => p.permissions_id),
      });
    }
    setModalOpen(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing && form.password.length > 0 && form.password.length < 8) {
      setFieldErrors({ password: 'The password must be at least 8 characters.' });
      return;
    }
    if (editing && form.password.length > 0 && form.password.length < 8) {
      setFieldErrors({ password: 'The password must be at least 8 characters.' });
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const payload: Record<string, unknown> = {
      // Trimmed like the login call: whitespace must never turn a user's
      // own values into phantom uniqueness conflicts.
      username: form.username.trim(),
      email: form.email.trim(),
      user_type: form.user_type,
      status: form.status,
    };
    if (form.password) payload.password = form.password;
    // Target-role-driven payload (legacy addUser.php): companies are sent
    // only for admin company / employee targets — selected checkboxes, or
    // the actor's single auto-linked company. Permissions only for
    // non-super-admin targets.
    if (targetNeedsCompanies) {
      payload.companies = autoLinkedCompany
        ? [autoLinkedCompany.company_id]
        : form.companies;
    }
    if (targetNeedsPermissions) {
      payload.permissions = form.permissions.filter(
        (id) =>
          !restrictedTargetPermissionNames.has(
            permissionCatalog.find((p) => p.permissions_id === id)
              ?.permissions_name ?? '',
          ),
      );
    }

    try {
      if (editing) {
        await api.users.update(editing.users_id, payload);
        toast.success('User updated successfully');
      } else {
        await api.users.create(payload);
        toast.success('User added successfully');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      const normalized = normalizeApiError(err);
      setFormError(normalized.message);
      setFieldErrors(normalized.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.users.remove(deleteTarget.users_id);
      toast.success('User deleted successfully');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      const normalized = normalizeApiError(err);
      toast.error(normalized.message);
      setDeleteTarget(null);
    }
  };

  const toggleStatus = async (target: User, next: boolean) => {
    const previous = users;
    setUsers((list) =>
      list.map((u) => (u.users_id === target.users_id ? { ...u, status: next } : u)),
    );
    try {
      await api.users.update(target.users_id, {
        username: target.username,
        email: target.email,
        user_type: target.user_type,
        status: next,
      });
    } catch (err) {
      setUsers(previous); // revert on failure — legacy checkbox behaviour
      toast.error(normalizeApiError(err).message);
    }
  };

  const grouped = useMemo(() => {
    const groups = new Map<string, Permission[]>();
    permissionCatalog
      // Legacy filterAddPermissions(): hide add/edit company rows for
      // admin company / employee targets.
      .filter((p) => !restrictedTargetPermissionNames.has(p.permissions_name))
      .forEach((p) => {
        const key = p.module_name ?? 'other';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(p);
      });
    return [...groups.entries()];
  }, [permissionCatalog, restrictedTargetPermissionNames]);

  const columns: Column<User>[] = [
    {
      key: 'username',
      header: 'Username',
      render: (row) => row.username,
      sortValue: (row) => row.username,
      searchValue: (row) => row.username,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => row.email,
      sortValue: (row) => row.email,
      searchValue: (row) => row.email,
    },
    {
      key: 'user_type',
      header: 'Role',
      render: (row) => USER_TYPE_LABELS[row.user_type],
      sortValue: (row) => row.user_type,
      searchValue: (row) => USER_TYPE_LABELS[row.user_type],
    },
    {
      key: 'companies',
      header: 'Companies',
      render: (row) =>
        (row.companies ?? []).map((c) => c.name).join(', ') || '—',
      searchValue: (row) => (row.companies ?? []).map((c) => c.name).join(' '),
    },
    {
      key: 'status',
      header: 'Active',
      render: (row) =>
        hasPermission('edit user') && row.user_type !== 'super admin' ? (
          <CheckField
            label=""
            checked={row.status}
            disabled={row.users_id === currentUser?.id}
            onChange={(next) => void toggleStatus(row, next)}
          />
        ) : row.status ? (
          <span className="vp-badge vp-badge-active">Active</span>
        ) : (
          <span className="vp-badge vp-badge-inactive">Inactive</span>
        ),
      sortValue: (row) => (row.status ? 1 : 0),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <>
          {hasPermission('edit user') && (
            <button
              type="button"
              className="vp-btn-icon"
              title="Edit user"
              aria-label={`Edit ${row.username}`}
              onClick={() => void openEdit(row)}
            >
              ✎
            </button>
          )}
          {hasPermission('delete user') && row.users_id !== currentUser?.id && (
            <button
              type="button"
              className="vp-btn-icon vp-btn-icon-danger"
              title="Delete user"
              aria-label={`Delete ${row.username}`}
              onClick={() => setDeleteTarget(row)}
            >
              🗑
            </button>
          )}
        </>
      ),
    },
  ];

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
      <div className="vp-page-header">
        <div>
          <h1 className="vp-page-title">Users</h1>
          <p className="vp-page-subtitle">Manage accounts, roles and permissions.</p>
        </div>
        {hasPermission('add user') && (
          <button type="button" className="vp-btn vp-btn-gold" onClick={openCreate}>
            + Add User
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={users}
        rowKey={(row) => row.users_id}
        loading={loading}
        emptyMessage="No users found."
        showRowNumbers
        currentPage={currentPage}
        perPage={perPage}
        totalRows={meta?.total ?? 0}
        onPageChange={setCurrentPage}
        onPerPageChange={(next) => {
          setPerPage(next);
          setCurrentPage(1);
        }}
      />

      <Modal
        open={modalOpen}
        title={editing ? `Edit User — ${editing.username}` : 'Add User'}
        onClose={() => setModalOpen(false)}
        wide
      >
        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
          )}

          <div className="vp-two-col">
            <FormField
              label="Username"
              required
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              error={fieldErrors.username}
              disabled={submitting}
            />
            <FormField
              label="Email"
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              error={fieldErrors.email}
              disabled={submitting}
            />
          </div>

          <div className="vp-two-col">
            <FormField
              label={editing ? 'New Password' : 'Password'}
              type="password"
              required={!editing}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              error={fieldErrors.password}
              hint={editing ? 'Leave blank to keep the current password.' : undefined}
              disabled={submitting}
            />
            <SelectField
              label="User Type"
              required
              value={form.user_type}
              onChange={(e) => {
                const type = e.target.value as UserType;
                setForm((f) => ({
                  ...f,
                  user_type: type,
                  // Legacy val(null): company selection cleared when the
                  // new type carries no company link.
                  companies: needsCompanies(type) ? f.companies : [],
                  permissions: applyRoleDefaults(type, permissionCatalog),
                }));
              }}
              error={fieldErrors.user_type}
              disabled={submitting}
            >
              {roleOptions.map((type) => (
                <option key={type} value={type}>
                  {USER_TYPE_LABELS[type]}
                </option>
              ))}
            </SelectField>
          </div>

          <CheckField
            label="Account active"
            checked={form.status}
            onChange={(checked) => setForm((f) => ({ ...f, status: checked }))}
            hint="Inactive users cannot log in."
          />

          {targetNeedsCompanies &&
            (autoLinkedCompany ? (
              <div className="vp-field">
                <span className="vp-label">
                  Company <span className="vp-required">*</span>
                </span>
                <input
                  className="vp-input"
                  type="text"
                  readOnly
                  value={autoLinkedCompany.name}
                  aria-readonly="true"
                />
                <p className="vp-hint">
                  Users you create are automatically linked to your company.
                </p>
                {fieldErrors.companies && (
                  <p className="vp-field-message" role="alert">{fieldErrors.companies}</p>
                )}
              </div>
            ) : (
              <div className="vp-field">
                <span className="vp-label">
                  Companies <span className="vp-required">*</span>
                </span>
                <div className="vp-accordion">
                  {assignableCompanies.length === 0 && (
                    <p className="vp-hint" style={{ padding: 10 }}>
                      No companies available to link.
                    </p>
                  )}
                  {assignableCompanies.map((company) => (
                    <label
                      key={company.company_id}
                      className="vp-check"
                      style={{ padding: '6px 14px' }}
                    >
                      <input
                        type="checkbox"
                        checked={form.companies.includes(company.company_id)}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            companies: e.target.checked
                              ? [...f.companies, company.company_id]
                              : f.companies.filter((id) => id !== company.company_id),
                          }))
                        }
                        disabled={submitting}
                      />
                      <span>{company.name}</span>
                    </label>
                  ))}
                </div>
                {fieldErrors.companies && (
                  <p className="vp-field-message" role="alert">{fieldErrors.companies}</p>
                )}
              </div>
            ))}

          {targetNeedsPermissions && (
            <div className="vp-field">
              <span className="vp-label">
                Permissions <span className="vp-required">*</span>
              </span>
              <p className="vp-hint" style={{ marginBottom: 6 }}>
                At least one permission is required for this role.
              </p>
              <div className="vp-accordion">
                {grouped.length === 0 && (
                  <p className="vp-hint" style={{ padding: 10 }}>
                    No permission catalog available for your role.
                  </p>
                )}
                {grouped.map(([moduleName, perms]) => (
                  <PermissionAccordionItem
                    key={moduleName}
                    moduleName={moduleName}
                    permissions={perms}
                    selected={form.permissions}
                    onToggle={(permissionId, checked) =>
                      setForm((f) => ({
                        ...f,
                        permissions: checked
                          ? [...f.permissions, permissionId]
                          : f.permissions.filter((id) => id !== permissionId),
                      }))
                    }
                    disabled={submitting}
                    restricted={actorType === 'admin company' || actorType === 'employee'}
                    currentUserPermissionNames={
                      new Set((currentUser?.permissions ?? []))
                    }
                  />
                ))}
              </div>
              {fieldErrors.permissions && (
                <p className="vp-field-message" role="alert">{fieldErrors.permissions}</p>
              )}
            </div>
          )}

          <div className="vp-form-actions">
            <button
              type="button"
              className="vp-btn vp-btn-ghost"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="vp-btn vp-btn-primary" disabled={submitting}>
              {submitting ? 'Saving…' : editing ? 'Update User' : 'Add User'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`Delete user "${deleteTarget?.username}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

interface AccordionItemProps {
  moduleName: string;
  permissions: Permission[];
  selected: number[];
  onToggle: (permissionId: number, checked: boolean) => void;
  disabled?: boolean;
  restricted: boolean;
  currentUserPermissionNames: Set<string>;
}

function PermissionAccordionItem({
  moduleName,
  permissions,
  selected,
  onToggle,
  disabled,
  restricted,
  currentUserPermissionNames,
}: AccordionItemProps) {
  const [open, setOpen] = useState(false);

  // Restricted actors (admin company / employee) may only see & grant
  // permissions they themselves hold (server-enforced; mirrored here).
  const visible = restricted
    ? permissions.filter((p) => currentUserPermissionNames.has(p.permissions_name))
    : permissions;

  if (visible.length === 0) return null;

  return (
    <div className="vp-accordion-item">
      <button
        type="button"
        className="vp-accordion-header"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span>{moduleName}</span>
        <span>{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="vp-accordion-body">
          {visible.map((permission) => (
            <label key={permission.permissions_id} className="vp-check">
              <input
                type="checkbox"
                checked={selected.includes(permission.permissions_id)}
                onChange={(e) => onToggle(permission.permissions_id, e.target.checked)}
                disabled={disabled}
              />
              <span>{permission.permissions_name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
