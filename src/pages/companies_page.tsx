import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/hooks/use_auth';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { Modal } from '@/components/modal';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import { FormField, CheckField } from '@/components/form_field';
import type { Company, PaginationMeta } from '@/types/api';

export default function CompaniesPage() {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const { selectedCompanyId, setCompanyId } = useCompanyScope();
  const toast = useToast();

  // Tier model: only platform admins (super admin / admin employee) may
  // toggle company status; company-scoped roles see read-only badges.
  const isGlobalAdmin =
    user?.user_type === 'super admin' || user?.user_type === 'admin employee';

  const [companies, setCompanies] = useState<Company[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', status: true });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);

  // Legacy companies.php: the list honors the company selector
  // (getCompanyFilter / getCompanyUserFilter).
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.companies.list(selectedCompanyId, { page: currentPage, perPage });
      setCompanies(result.data);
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

  // Filter reset: a new company scope invalidates the current page.
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCompanyId]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', email: '', phone: '', status: true });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (company: Company) => {
    setEditing(company);
    setForm({
      name: company.name,
      email: company.email,
      phone: company.phone,
      status: company.status,
    });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (editing) {
        await api.companies.update(editing.company_id, form);
        toast.success('Company updated successfully');
      } else {
        await api.companies.create(form);
        toast.success('Company added successfully');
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

  const toggleStatus = async (company: Company, next: boolean) => {
    const previous = companies;
    setCompanies((list) =>
      list.map((c) => (c.company_id === company.company_id ? { ...c, status: next } : c)),
    );
    try {
      await api.companies.setStatus(company.company_id, next);
    } catch (err) {
      setCompanies(previous);
      toast.error(normalizeApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.companies.remove(deleteTarget.company_id);
      toast.success('Company deleted successfully.');
      setDeleteTarget(null);
      setCompanyId('all');
      await load();
    } catch (err) {
      toast.error(normalizeApiError(err).message);
      setDeleteTarget(null);
    }
  };

  const columns: Column<Company>[] = [
    {
      key: 'name',
      header: 'Company Name',
      render: (row) => row.name,
      sortValue: (row) => row.name,
      searchValue: (row) => row.name,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => row.email,
      sortValue: (row) => row.email,
      searchValue: (row) => row.email,
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => row.phone,
      sortValue: (row) => row.phone,
      searchValue: (row) => row.phone,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        isGlobalAdmin ? (
          <CheckField
            label=""
            checked={row.status}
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
          {hasPermission('edit company') && (
            <button
              type="button"
              className="vp-btn-icon"
              title="Edit company"
              aria-label={`Edit ${row.name}`}
              onClick={() => openEdit(row)}
            >
              ✎
            </button>
          )}
          {hasPermission('delete company') && (
            <button
              type="button"
              className="vp-btn-icon vp-btn-icon-danger"
              title="Delete company"
              aria-label={`Delete ${row.name}`}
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
          <h1 className="vp-page-title">Companies</h1>
          <p className="vp-page-subtitle">
            Tenant companies. Deleting is blocked while users or company info are attached.
          </p>
        </div>
        {hasPermission('add company') && (
          <button type="button" className="vp-btn vp-btn-gold" onClick={openCreate}>
            + Add Company
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={companies}
        rowKey={(row) => row.company_id}
        loading={loading}
        emptyMessage="No companies found."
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
        title={editing ? `Edit Company — ${editing.name}` : 'Add Company'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
          )}

          <FormField
            label="Company Name"
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            error={fieldErrors.name}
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
          <FormField
            label="Phone"
            required
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            error={fieldErrors.phone}
            disabled={submitting}
          />
          <CheckField
            label="Active"
            checked={form.status}
            onChange={(checked) => setForm((f) => ({ ...f, status: checked }))}
          />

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
              {submitting ? 'Saving…' : editing ? 'Update Company' : 'Add Company'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`Delete company "${deleteTarget?.name}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
