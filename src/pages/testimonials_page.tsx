import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { Modal } from '@/components/modal';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import { FormField, SelectField, TextAreaField } from '@/components/form_field';
import { ImageUpload } from '@/components/image_upload';
import type { PaginationMeta, Testimonial, TestimonialStatus } from '@/types/api';

// WhatsApp deep links need a bare digit string (country code included, no
// "+", spaces or dashes). An empty result → render plain text rather than a
// wa.me link that goes nowhere.
function toWhatsAppNumber(phone: string | null): string {
  return (phone ?? '').replace(/\D/g, '');
}

const EMPTY_FORM = {
  companiesinfo_id: '',
  client_name: '',
  email: '',
  phone_number: '',
  testimonial: '',
  client_image: '',
  rating: '5',
  status: 'pending' as TestimonialStatus,
};

type TestimonialForm = typeof EMPTY_FORM;

export default function TestimonialsPage() {
  const { hasPermission } = usePermissions();
  const { sites, selectedCompanyId } = useCompanyScope();
  const toast = useToast();

  const [rows, setRows] = useState<Testimonial[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<TestimonialForm>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<Testimonial | null>(null);

  // Moderation (publish/unpublish) is gated on `edit testimonials`; the
  // backend re-checks the same permission and enforces tenancy.
  const canEdit = hasPermission('edit testimonials');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.testimonials.list(selectedCompanyId, { page: currentPage, perPage });
      setRows(result.data);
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

  const siteName = (siteId: number) =>
    sites.find((s) => s.companiesInfo_id === siteId)?.company_name ?? `#${siteId}`;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = async (row: Testimonial) => {
    setEditingId(row.testimonials_id);
    setFormError(null);
    setFieldErrors({});
    try {
      const detail = await api.testimonials.get(row.testimonials_id);
      setForm({
        companiesinfo_id: String(detail.companiesinfo_id),
        client_name: detail.client_name,
        email: detail.email,
        phone_number: detail.phone_number ?? '',
        testimonial: detail.testimonial,
        client_image: detail.client_image ?? '',
        rating: String(detail.rating),
        status: detail.status,
      });
    } catch {
      setForm({
        companiesinfo_id: String(row.companiesinfo_id),
        client_name: row.client_name,
        email: row.email,
        phone_number: row.phone_number ?? '',
        testimonial: row.testimonial,
        client_image: row.client_image ?? '',
        rating: String(row.rating),
        status: row.status,
      });
    }
    setModalOpen(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const payload: Record<string, unknown> = {
        companiesinfo_id: Number(form.companiesinfo_id),
        client_name: form.client_name,
        email: form.email,
        phone_number: form.phone_number.trim() || null,
        testimonial: form.testimonial,
        client_image: form.client_image || null,
        rating: Number(form.rating),
      };
      if (editingId !== null) {
        payload.status = form.status;
        await api.testimonials.update(editingId, payload);
        toast.success('Testimonial updated successfully');
      } else {
        // Store forces 'pending' — new testimonials never publish directly.
        await api.testimonials.create(payload);
        toast.success('Testimonial added successfully — pending approval');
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

  // One-click moderation: optimistic flip, rollback + toast on failure.
  const setStatus = async (row: Testimonial, status: TestimonialStatus) => {
    const previous = rows;
    setRows((list) =>
      list.map((t) => (t.testimonials_id === row.testimonials_id ? { ...t, status } : t)),
    );
    try {
      await api.testimonials.setStatus(row.testimonials_id, status);
    } catch (err) {
      setRows(previous);
      toast.error(normalizeApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.testimonials.remove(deleteTarget.testimonials_id);
      toast.success('Testimonial deleted successfully');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(normalizeApiError(err).message);
      setDeleteTarget(null);
    }
  };

  const columns: Column<Testimonial>[] = [
    {
      key: 'client_name',
      header: 'Client Name',
      render: (row) => row.client_name,
      sortValue: (row) => row.client_name,
      searchValue: (row) => row.client_name,
    },
    {
      key: 'site',
      header: 'Company Info',
      render: (row) => siteName(row.companiesinfo_id),
      sortValue: (row) => siteName(row.companiesinfo_id),
      searchValue: (row) => siteName(row.companiesinfo_id),
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => (
        <a className="vp-link" href={`mailto:${row.email}`}>
          {row.email}
        </a>
      ),
      sortValue: (row) => row.email,
      searchValue: (row) => row.email,
    },
    {
      key: 'phone_number',
      header: 'Phone Number',
      render: (row) => {
        const wa = toWhatsAppNumber(row.phone_number);
        return wa ? (
          <a
            className="vp-link"
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {row.phone_number}
          </a>
        ) : (
          '—'
        );
      },
      sortValue: (row) => row.phone_number ?? '',
      searchValue: (row) => row.phone_number ?? '',
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (row) => `${'★'.repeat(row.rating)}${'☆'.repeat(5 - row.rating)}`,
      sortValue: (row) => row.rating,
    },
    {
      key: 'testimonial',
      header: 'Testimonial',
      render: (row) =>
        row.testimonial.length > 60 ? `${row.testimonial.slice(0, 60)}…` : row.testimonial,
      sortValue: (row) => row.testimonial,
      searchValue: (row) => row.testimonial,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        canEdit ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span className={row.status === 'active' ? 'vp-badge vp-badge-active' : 'vp-badge vp-badge-inactive'}>
              {row.status === 'active' ? 'Active' : 'Pending'}
            </span>
            <button
              type="button"
              className="vp-btn vp-btn-sm vp-btn-gold"
              title={row.status === 'active' ? 'Unpublish testimonial' : 'Publish testimonial'}
              aria-label={`${row.status === 'active' ? 'Unpublish' : 'Publish'} testimonial ${row.testimonials_id}`}
              onClick={() => void setStatus(row, row.status === 'active' ? 'pending' : 'active')}
            >
              {row.status === 'active' ? 'Unpublish' : 'Publish'}
            </button>
          </span>
        ) : (
          <span className={row.status === 'active' ? 'vp-badge vp-badge-active' : 'vp-badge vp-badge-inactive'}>
            {row.status === 'active' ? 'Active' : 'Pending'}
          </span>
        ),
      sortValue: (row) => row.status,
      searchValue: (row) => row.status,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <>
          {canEdit && (
            <button
              type="button"
              className="vp-btn-icon"
              title="Edit testimonial"
              aria-label={`Edit testimonial ${row.testimonials_id}`}
              onClick={() => void openEdit(row)}
            >
              ✎
            </button>
          )}
          {hasPermission('delete testimonials') && (
            <button
              type="button"
              className="vp-btn-icon vp-btn-icon-danger"
              title="Delete testimonial"
              aria-label={`Delete testimonial ${row.testimonials_id}`}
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

  const selectedSiteId = form.companiesinfo_id;

  return (
    <div className="vp-page">
      <div className="vp-page-header">
        <div>
          <h1 className="vp-page-title">Testimonials</h1>
          <p className="vp-page-subtitle">
            Client testimonials per company info site. New entries stay pending until approved.
          </p>
        </div>
        {hasPermission('add testimonials') && (
          <button type="button" className="vp-btn vp-btn-gold" onClick={openCreate}>
            + Add Testimonial
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.testimonials_id}
        loading={loading}
        emptyMessage="No testimonials found."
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
        title={`${editingId !== null ? 'Edit' : 'Add'} Testimonial`}
        onClose={() => setModalOpen(false)}
        wide
      >
        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
          )}

          <SelectField
            label="Company Info"
            required
            value={selectedSiteId}
            onChange={(e) =>
              setForm((f) => ({ ...f, companiesinfo_id: e.target.value }))
            }
            error={fieldErrors.companiesinfo_id}
            disabled={submitting}
          >
            <option value="">Select a company info site…</option>
            {sites.map((site) => (
              <option key={site.companiesInfo_id} value={site.companiesInfo_id}>
                {site.company_name}
              </option>
            ))}
          </SelectField>

          <FormField
            label="Client Name"
            required
            value={form.client_name}
            onChange={(e) => setForm((f) => ({ ...f, client_name: e.target.value }))}
            error={fieldErrors.client_name}
            disabled={submitting}
          />

          <FormField
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            error={fieldErrors.email}
            disabled={submitting}
          />

          <FormField
            label="Phone Number"
            value={form.phone_number}
            onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
            error={fieldErrors.phone_number}
            hint="Optional — rendered as a WhatsApp contact link."
            disabled={submitting}
          />

          <SelectField
            label="Rating"
            required
            value={form.rating}
            onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))}
            error={fieldErrors.rating}
            disabled={submitting}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {'★'.repeat(n)}{'☆'.repeat(5 - n)} ({n}/5)
              </option>
            ))}
          </SelectField>

          <TextAreaField
            label="Testimonial"
            required
            value={form.testimonial}
            onChange={(e) => setForm((f) => ({ ...f, testimonial: e.target.value }))}
            error={fieldErrors.testimonial}
            disabled={submitting}
          />

          <ImageUpload
            module="testimonials"
            companyInfoId={selectedSiteId === '' ? undefined : Number(selectedSiteId)}
            value={form.client_image || null}
            onChange={(path) => setForm((f) => ({ ...f, client_image: path }))}
            label="Client Image"
            error={fieldErrors.client_image}
            disabled={submitting}
          />

          {editingId !== null && (
            <SelectField
              label="Status"
              required
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TestimonialStatus }))}
              error={fieldErrors.status}
              disabled={submitting}
            >
              <option value="pending">Pending</option>
              <option value="active">Active (published)</option>
            </SelectField>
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
              {submitting ? 'Saving…' : editingId !== null ? 'Update Testimonial' : 'Add Testimonial'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`Delete the testimonial from "${deleteTarget?.client_name}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
