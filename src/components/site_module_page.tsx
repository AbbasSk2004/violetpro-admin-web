import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { normalizeApiError } from '@/api/client';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { Modal } from '@/components/modal';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import { CheckField, SelectField, TextAreaField, FormField } from '@/components/form_field';
import { ImageUpload } from '@/components/image_upload';
import { resolveImageUrl } from '@/utils/resolve_image_url';
import type { UploadModule } from '@/config/constants';
import type { PaginationMeta, PaginatedResponse } from '@/types/api';

export interface SiteFieldSpec {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select';
  required: boolean;
  hint?: string;
  /** For select fields: option provider. */
  options?: (sites: { companiesInfo_id: number; company_name: string }[]) => {
    value: string | number;
    label: string;
  }[];
}

export interface SiteModuleConfig<T> {
  title: string;
  subtitle: string;
  singular: string;
  permissions: { view: string; add: string; edit: string; remove: string };
  uploadModule: UploadModule;
  /** Company scope + pagination passed through to the paginated index call. */
  list: (companyId?: number | 'all', pagination?: { page?: number; perPage?: number }) => Promise<PaginatedResponse<T>>;
  get: (id: number) => Promise<T>;
  create: (payload: Record<string, unknown>) => Promise<T>;
  update: (id: number, payload: Record<string, unknown>) => Promise<T>;
  remove: (id: number) => Promise<{ message: string }>;
  setStatus?: (id: number, status: boolean) => Promise<{ message: string }>;
  rowId: (row: T) => number;
  rowSiteId: (row: T) => number;
  fieldSpecs: SiteFieldSpec[];
  extraColumns: Column<T>[];
  emptyForm: Record<string, unknown>;
  toPayload: (form: Record<string, unknown>) => Record<string, unknown>;
  fromRow: (row: T) => Record<string, unknown>;
  hasStatus: boolean;
  hasImage: boolean;
  imageLabel?: string;
  legacyProductCategory?: boolean;
  /** Parity option: legacy mission.php showed an owning-company column. */
  showCompanyColumn?: boolean;
}

/**
 * Shared implementation for SITE-SCOPED modules (FAQ, Gallery, Mission,
 * Vision, Product Categories, Products): rows carry `companiesinfo_id`
 * (lowercase — Gallery/Mission/Vision/Categories/Products) or
 * `companiesInfo_id` (capital I — FAQ). Configured per module.
 */
export function SiteModulePage<
  T extends { image?: string; status?: boolean },
>(config: SiteModuleConfig<T>) {
  return function SitePage() {
    const { hasPermission } = usePermissions();
    const { sites, selectedCompanyId } = useCompanyScope();
    const toast = useToast();

    const [rows, setRows] = useState<T[]>([]);
    const [meta, setMeta] = useState<PaginationMeta | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<Record<string, unknown>>(config.emptyForm);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    const [deleteTarget, setDeleteTarget] = useState<T | null>(null);

    const siteIdKey = config.fieldSpecs.some((s) => s.name === 'companiesInfo_id')
      ? 'companiesInfo_id'
      : 'companiesinfo_id';

    // The site-ID key is rendered as the Company Info dropdown above —
    // filter it out of the generic field loop (parity fix: no duplicate field).
    const renderableFields = config.fieldSpecs.filter(
      (spec) => spec.name !== 'companiesInfo_id' && spec.name !== 'companiesinfo_id',
    );

    const load = useCallback(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await config.list(selectedCompanyId, { page: currentPage, perPage });
        setRows(result.data);
        setMeta(result.meta);
      } catch (err) {
        setError(normalizeApiError(err).message);
      } finally {
        setLoading(false);
      }
    }, [config, selectedCompanyId, currentPage, perPage]);

    useEffect(() => {
      void load();
    }, [load]);

    // Filter reset: a new company scope invalidates the current page —
    // forcefully snap back to page 1 so we never request a page that no
    // longer exists in the new scope.
    useEffect(() => {
      setCurrentPage(1);
    }, [selectedCompanyId]);

    const openCreate = () => {
      setEditingId(null);
      setForm({ ...config.emptyForm });
      setFormError(null);
      setFieldErrors({});
      setModalOpen(true);
    };

    const openEdit = async (row: T) => {
      setEditingId(config.rowId(row));
      setFormError(null);
      setFieldErrors({});
      try {
        const detail = await config.get(config.rowId(row));
        setForm(config.fromRow(detail));
      } catch {
        setForm(config.fromRow(row));
      }
      setModalOpen(true);
    };

    const submit = async (e: FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      setFormError(null);
      setFieldErrors({});
      try {
        const payload = config.toPayload(form);
        if (editingId !== null) {
          await config.update(editingId, payload);
          toast.success(`${config.singular} updated successfully`);
        } else {
          await config.create(payload);
          toast.success(`${config.singular} added successfully`);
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

    const toggleStatus = async (row: T, next: boolean) => {
      if (!config.setStatus) return;
      const previous = rows;
      setRows((list) =>
        list.map((r) =>
          config.rowId(r) === config.rowId(row) ? { ...r, status: next } : r,
        ),
      );
      try {
        await config.setStatus(config.rowId(row), next);
        await load();
      } catch (err) {
        setRows(previous);
        toast.error(normalizeApiError(err).message);
      }
    };

    const confirmDelete = async () => {
      if (!deleteTarget) return;
      try {
        await config.remove(config.rowId(deleteTarget));
        toast.success(`${config.singular} deleted successfully`);
        setDeleteTarget(null);
        await load();
      } catch (err) {
        toast.error(normalizeApiError(err).message);
        setDeleteTarget(null);
      }
    };

    const siteName = (siteId: number) =>
      sites.find((s) => s.companiesInfo_id === siteId)?.company_name ?? `#${siteId}`;

    const columns: Column<T>[] = useMemo(
      () => [
        {
          key: 'site',
          header: 'Company Info',
          render: (row) => siteName(config.rowSiteId(row)),
          sortValue: (row) => siteName(config.rowSiteId(row)),
          searchValue: (row) => siteName(config.rowSiteId(row)),
        },
        ...(config.showCompanyColumn
          ? [
              {
                key: 'company',
                header: 'Companies',
                render: (row: T) =>
                  sites.find((s) => s.companiesInfo_id === config.rowSiteId(row))
                    ?.companies?.[0]?.name ?? '—',
                searchValue: (row: T) =>
                  sites.find((s) => s.companiesInfo_id === config.rowSiteId(row))
                    ?.companies?.[0]?.name ?? '',
              } as Column<T>,
            ]
          : []),
        ...config.extraColumns,
        ...(config.hasImage
          ? [
              {
                key: 'image',
                header: 'Image',
                render: (row: T) => (
                  <img
                    src={resolveImageUrl(row.image ?? '', {
                      productCategoryLegacy: config.legacyProductCategory,
                    })}
                    alt={config.singular}
                    className="vp-image-thumb"
                    style={{ width: 60, height: 40 }}
                  />
                ),
              } as Column<T>,
            ]
          : []),
        ...(config.hasStatus
          ? [
              {
                key: 'status',
                header: 'Status',
                render: (row: T) =>
                  hasPermission(config.permissions.edit) ? (
                    <CheckField
                      label=""
                      checked={Boolean(row.status)}
                      onChange={(next) => void toggleStatus(row, next)}
                    />
                  ) : row.status ? (
                    <span className="vp-badge vp-badge-active">Active</span>
                  ) : (
                    <span className="vp-badge vp-badge-inactive">Inactive</span>
                  ),
                sortValue: (row: T) => (row.status ? 1 : 0),
              } as Column<T>,
            ]
          : []),
        {
          key: 'actions',
          header: 'Actions',
          render: (row: T) => (
            <>
              {hasPermission(config.permissions.edit) && (
                <button
                  type="button"
                  className="vp-btn-icon"
                  title={`Edit ${config.singular}`}
                  aria-label={`Edit ${config.singular}`}
                  onClick={() => void openEdit(row)}
                >
                  ✎
                </button>
              )}
              {hasPermission(config.permissions.remove) && (
                <button
                  type="button"
                  className="vp-btn-icon vp-btn-icon-danger"
                  title={`Delete ${config.singular}`}
                  aria-label={`Delete ${config.singular}`}
                  onClick={() => setDeleteTarget(row)}
                >
                  🗑
                </button>
              )}
            </>
          ),
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [rows, sites, config, hasPermission],
    );

    // Server-side ?company_id= filtering (legacy *Filter/*UserFilter) —
    // no client-side row filter needed anymore.
    const visibleRows = rows;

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

    const selectedSiteId = (form[siteIdKey] as number | string) ?? '';

    return (
      <div className="vp-page">
        <div className="vp-page-header">
          <div>
            <h1 className="vp-page-title">{config.title}</h1>
            <p className="vp-page-subtitle">{config.subtitle}</p>
          </div>
          {hasPermission(config.permissions.add) && (
            <button type="button" className="vp-btn vp-btn-gold" onClick={openCreate}>
              + Add {config.singular}
            </button>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={visibleRows}
          rowKey={(row) => config.rowId(row)}
          loading={loading}
          emptyMessage={`No ${config.title.toLowerCase()} found.`}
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
          title={`${editingId !== null ? 'Edit' : 'Add'} ${config.singular}`}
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
                setForm((f) => ({
                  ...f,
                  [siteIdKey]: e.target.value === '' ? '' : Number(e.target.value),
                }))
              }
              error={fieldErrors[siteIdKey]}
              disabled={submitting}
            >
              <option value="">Select a company info site…</option>
              {sites.map((site) => (
                <option key={site.companiesInfo_id} value={site.companiesInfo_id}>
                  {site.company_name}
                </option>
              ))}
            </SelectField>

            {renderableFields.map((spec) => {
              if (spec.type === 'select' && spec.options) {
                return (
                  <SelectField
                    key={spec.name}
                    label={spec.label}
                    required={spec.required}
                    value={String(form[spec.name] ?? '')}
                    onChange={(e) => setForm((f) => ({ ...f, [spec.name]: e.target.value }))}
                    error={fieldErrors[spec.name]}
                    hint={spec.hint}
                    disabled={submitting}
                  >
                    <option value="">Select…</option>
                    {spec.options(sites).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectField>
                );
              }
              if (spec.type === 'textarea') {
                return (
                  <TextAreaField
                    key={spec.name}
                    label={spec.label}
                    required={spec.required}
                    value={String(form[spec.name] ?? '')}
                    onChange={(e) => setForm((f) => ({ ...f, [spec.name]: e.target.value }))}
                    error={fieldErrors[spec.name]}
                    hint={spec.hint}
                    disabled={submitting}
                  />
                );
              }
              return (
                <FormField
                  key={spec.name}
                  label={spec.label}
                  required={spec.required}
                  type={spec.type === 'number' ? 'number' : 'text'}
                  value={String(form[spec.name] ?? '')}
                  onChange={(e) => setForm((f) => ({ ...f, [spec.name]: e.target.value }))}
                  error={fieldErrors[spec.name]}
                  hint={spec.hint}
                  disabled={submitting}
                />
              );
            })}

            {config.hasImage && (
              <ImageUpload
                module={config.uploadModule}
                companyInfoId={
                  selectedSiteId === '' ? undefined : Number(selectedSiteId)
                }
                value={(form.image as string) || null}
                onChange={(path) => setForm((f) => ({ ...f, image: path }))}
                label={config.imageLabel ?? 'Image'}
                required={editingId === null}
                error={fieldErrors.image}
                disabled={submitting}
                legacyProductCategory={config.legacyProductCategory}
              />
            )}

            {config.hasStatus && (
              <CheckField
                label="Active"
                checked={Boolean(form.status)}
                onChange={(checked) => setForm((f) => ({ ...f, status: checked }))}
              />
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
                {submitting ? 'Saving…' : editingId !== null ? `Update ${config.singular}` : `Add ${config.singular}`}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={deleteTarget !== null}
          message={`Delete this ${config.singular.toLowerCase()}?`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    );
  };
}
