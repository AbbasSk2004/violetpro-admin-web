import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { Modal } from '@/components/modal';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import { FormField, SelectField, CheckField } from '@/components/form_field';
import { ImageUpload } from '@/components/image_upload';
import { UPLOAD_MODULES } from '@/config/constants';
import type { Company, CompanyInfo, PaginationMeta } from '@/types/api';
import { resolveImageUrl } from '@/utils/resolve_image_url';

interface SiteFormState {
  company_name: string;
  company_id: number | '';
  contact_title: string;
  about_us_title: string;
  mission_title: string;
  vision_title: string;
  our_services_title: string;
  impacts_title: string;
  products_title: string;
  faq_title: string;
  gallery_title: string;
  header_image: string;
  status: boolean;
}

const emptyForm: SiteFormState = {
  company_name: '',
  company_id: '',
  contact_title: '',
  about_us_title: '',
  mission_title: '',
  vision_title: '',
  our_services_title: '',
  impacts_title: '',
  products_title: '',
  faq_title: '',
  gallery_title: '',
  header_image: '',
  status: false,
};

export default function CompanyInfoPage() {
  const { hasPermission } = usePermissions();
  const { companies, selectedCompanyId } = useCompanyScope();
  const toast = useToast();

  const [list, setList] = useState<CompanyInfo[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyInfo | null>(null);
  const [form, setForm] = useState<SiteFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<CompanyInfo | null>(null);

  // Legacy companiesInfo.php: the list honors the company selector
  // (getCompanyInfoFilter / getCompanyInfoUserFilter). The create-modal
  // company select stays unscoped (legacy addInfo.php used getCompany()).
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.companyInfo.list(selectedCompanyId, { page: currentPage, perPage });
      setList(result.data);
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
    setForm({ ...emptyForm });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (site: CompanyInfo) => {
    setEditing(site);
    setForm({
      company_name: site.company_name,
      company_id: site.companies?.[0]?.company_id ?? '',
      contact_title: site.contact_title ?? '',
      about_us_title: site.about_us_title ?? '',
      mission_title: site.mission_title ?? '',
      vision_title: site.vision_title ?? '',
      our_services_title: site.our_services_title ?? '',
      impacts_title: site.impacts_title ?? '',
      products_title: site.products_title ?? '',
      faq_title: site.faq_title ?? '',
      gallery_title: site.gallery_title ?? '',
      header_image: site.header_image,
      status: site.status,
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
      const payload: Record<string, unknown> = {
        company_name: form.company_name,
        company_id: form.company_id === '' ? undefined : Number(form.company_id),
        contact_title: form.contact_title,
        header_image: form.header_image,
        status: form.status,
        about_us_title: form.about_us_title || null,
        mission_title: form.mission_title || null,
        vision_title: form.vision_title || null,
        our_services_title: form.our_services_title || null,
        impacts_title: form.impacts_title || null,
        products_title: form.products_title || null,
        faq_title: form.faq_title || null,
        gallery_title: form.gallery_title || null,
      };

      if (editing) {
        await api.companyInfo.update(editing.companiesInfo_id, payload);
        toast.success('Company Info updated successfully.');
      } else {
        await api.companyInfo.create(payload);
        toast.success('Company information added successfully');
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

  const toggleStatus = async (site: CompanyInfo, next: boolean) => {
    const previous = list;
    setList((rows) =>
      rows.map((s) => (s.companiesInfo_id === site.companiesInfo_id ? { ...s, status: next } : s)),
    );
    try {
      await api.companyInfo.setStatus(site.companiesInfo_id, next);
      await load(); // sibling deactivation is server-side — re-sync
    } catch (err) {
      setList(previous);
      toast.error(normalizeApiError(err).message);
    }
  };

  const confirmDelete = async (content: 'delete' | 'keep') => {
    if (!deleteTarget) return;
    try {
      // The API reports what happened to the site's shared content.
      const result = await api.companyInfo.remove(deleteTarget.companiesInfo_id, content);
      toast.success(result.message);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(normalizeApiError(err).message);
      setDeleteTarget(null);
    }
  };

  const columns: Column<CompanyInfo>[] = [
    {
      key: 'company',
      header: 'Company',
      render: (row) => row.companies?.[0]?.name ?? '—',
      sortValue: (row) => row.companies?.[0]?.name ?? '',
      searchValue: (row) => row.companies?.[0]?.name ?? '',
    },
    {
      key: 'company_name',
      header: 'Company Info',
      render: (row) => row.company_name,
      sortValue: (row) => row.company_name,
      searchValue: (row) => row.company_name,
    },
    {
      key: 'header_image',
      header: 'Image',
      render: (row) => (
        <img
          src={resolveImageUrl(row.header_image)}
          alt="Header"
          className="vp-image-thumb"
          style={{ width: 60, height: 40 }}
        />
      ),
    },
    {
      key: 'about_us_title',
      header: 'About Us Title',
      render: (row) => row.about_us_title || '—',
      searchValue: (row) => row.about_us_title ?? '',
    },
    {
      key: 'our_services_title',
      header: 'Our Services Title',
      render: (row) => row.our_services_title || '—',
      searchValue: (row) => row.our_services_title ?? '',
    },
    {
      key: 'products_title',
      header: 'Products Title',
      render: (row) => row.products_title || '—',
      searchValue: (row) => row.products_title ?? '',
    },
    {
      key: 'impacts_title',
      header: 'Impact Title',
      render: (row) => row.impacts_title || '—',
      searchValue: (row) => row.impacts_title ?? '',
    },
    {
      key: 'mission_title',
      header: 'Mission Title',
      render: (row) => row.mission_title || '—',
      searchValue: (row) => row.mission_title ?? '',
    },
    {
      key: 'vision_title',
      header: 'Vision Title',
      render: (row) => row.vision_title || '—',
      searchValue: (row) => row.vision_title ?? '',
    },
    {
      key: 'faq_title',
      header: 'FAQ Title',
      render: (row) => row.faq_title || '—',
      searchValue: (row) => row.faq_title ?? '',
    },
    {
      key: 'gallery_title',
      header: 'Gallery Title',
      render: (row) => row.gallery_title || '—',
      searchValue: (row) => row.gallery_title ?? '',
    },
    {
      key: 'contact_title',
      header: 'Contact Title',
      render: (row) => row.contact_title,
      searchValue: (row) => row.contact_title,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        hasPermission('edit companyInfo') ? (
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
          {hasPermission('edit companyInfo') && (
            <button
              type="button"
              className="vp-btn-icon"
              title="Edit site"
              aria-label={`Edit ${row.company_name}`}
              onClick={() => openEdit(row)}
            >
              ✎
            </button>
          )}
          {hasPermission('delete companyInfo') && (
            <button
              type="button"
              className="vp-btn-icon vp-btn-icon-danger"
              title="Delete site"
              aria-label={`Delete ${row.company_name}`}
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
          <h1 className="vp-page-title">Company Info</h1>
          <p className="vp-page-subtitle">
            Site manager — one active site per company; the first site auto-activates.
          </p>
        </div>
        {hasPermission('add companyInfo') && (
          <button type="button" className="vp-btn vp-btn-gold" onClick={openCreate}>
            + Add Company Info
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={list}
        rowKey={(row) => row.companiesInfo_id}
        loading={loading}
        emptyMessage="No company info found."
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
        title={editing ? `Edit Company Info — ${editing.company_name}` : 'Add Company Info'}
        onClose={() => setModalOpen(false)}
        wide
      >
        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
          )}

          <div className="vp-two-col">
            <FormField
              label="Site Name"
              required
              value={form.company_name}
              onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))}
              error={fieldErrors.company_name}
              hint="This is the site name, not the company name."
              disabled={submitting}
            />
            <SelectField
              label="Owning Company"
              required
              value={form.company_id}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  company_id: e.target.value === '' ? '' : Number(e.target.value),
                }))
              }
              error={fieldErrors.company_id}
              disabled={submitting}
            >
              <option value="">Select a company…</option>
              {companies.map((company: Company) => (
                <option key={company.company_id} value={company.company_id}>
                  {company.name}
                </option>
              ))}
            </SelectField>
          </div>

          <ImageUpload
            module={UPLOAD_MODULES.companyInfo}
            value={form.header_image || null}
            onChange={(path) => setForm((f) => ({ ...f, header_image: path }))}
            label="Header Image"
            required={!editing}
            error={fieldErrors.header_image}
            disabled={submitting}
          />

          <FormField
            label="Contact Title"
            required
            value={form.contact_title}
            onChange={(e) => setForm((f) => ({ ...f, contact_title: e.target.value }))}
            error={fieldErrors.contact_title}
            disabled={submitting}
          />

          <div className="vp-two-col">
            <FormField
              label="About Us Title"
              required
              value={form.about_us_title}
              onChange={(e) => setForm((f) => ({ ...f, about_us_title: e.target.value }))}
              error={fieldErrors.about_us_title}
              disabled={submitting}
            />
            <FormField
              label="Our Services Title"
              required
              value={form.our_services_title}
              onChange={(e) => setForm((f) => ({ ...f, our_services_title: e.target.value }))}
              error={fieldErrors.our_services_title}
              disabled={submitting}
            />
            <FormField
              label="Impacts Title"
              required
              value={form.impacts_title}
              onChange={(e) => setForm((f) => ({ ...f, impacts_title: e.target.value }))}
              error={fieldErrors.impacts_title}
              disabled={submitting}
            />
            <FormField
              label="Products Title"
              required
              value={form.products_title}
              onChange={(e) => setForm((f) => ({ ...f, products_title: e.target.value }))}
              error={fieldErrors.products_title}
              disabled={submitting}
            />
            <FormField
              label="Mission Title"
              required
              value={form.mission_title}
              onChange={(e) => setForm((f) => ({ ...f, mission_title: e.target.value }))}
              error={fieldErrors.mission_title}
              disabled={submitting}
            />
            <FormField
              label="Vision Title"
              required
              value={form.vision_title}
              onChange={(e) => setForm((f) => ({ ...f, vision_title: e.target.value }))}
              error={fieldErrors.vision_title}
              disabled={submitting}
            />
            <FormField
              label="FAQ Title"
              required
              value={form.faq_title}
              onChange={(e) => setForm((f) => ({ ...f, faq_title: e.target.value }))}
              error={fieldErrors.faq_title}
              disabled={submitting}
            />
            <FormField
              label="Gallery Title"
              required
              value={form.gallery_title}
              onChange={(e) => setForm((f) => ({ ...f, gallery_title: e.target.value }))}
              error={fieldErrors.gallery_title}
              disabled={submitting}
            />
          </div>

          <CheckField
            label="Active"
            checked={form.status}
            onChange={(checked) => setForm((f) => ({ ...f, status: checked }))}
            hint="Activating deactivates the company's other sites."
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
              {submitting ? 'Saving…' : editing ? 'Update Company Info' : 'Add Company Info'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`Delete company info "${deleteTarget?.company_name}"?`}
        warning="About, Services and Impacts linked to this site are deleted with it — or kept and unlinked if you choose Keep. FAQs, Gallery, Products and other site-only content are always deleted with the site."
        confirmLabel="Delete site + content"
        alternativeLabel="Keep content (unlink)"
        onAlternative={() => void confirmDelete('keep')}
        onConfirm={() => void confirmDelete('delete')}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

