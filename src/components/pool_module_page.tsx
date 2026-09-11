import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { normalizeApiError, type LinkStatusValue } from '@/api/client';
import { usePermissions } from '@/hooks/use_permissions';
import { useCompanyScope } from '@/store/company_scope_store';
import { DataTable, type Column } from '@/components/data_table';
import { Modal } from '@/components/modal';
import { ConfirmDialog } from '@/components/confirm_dialog';
import { useToast } from '@/components/toast';
import { CheckField, FormField, TextAreaField } from '@/components/form_field';
import { ImageUpload } from '@/components/image_upload';
import { resolveImageUrl } from '@/utils/resolve_image_url';
import type { UploadModule } from '@/config/constants';
import type { PaginationMeta, PaginatedResponse } from '@/types/api';

export interface PoolFieldSpec {
  name: 'text' | 'title' | 'sub_title' | 'impact_name' | 'number';
  label: string;
  type: 'text' | 'textarea' | 'number';
  required: boolean;
  hint?: string;
}

export interface PoolModuleConfig<T> {
  /** Module title & subtitle on the page. */
  title: string;
  subtitle: string;
  singular: string;
  permissions: { view: string; add: string; edit: string; remove: string };
  uploadModule: UploadModule;
  /** API adapter closures (create/update/remove/setStatus/list). */
  list: (companyId?: number | 'all', pagination?: { page?: number; perPage?: number }, linkStatus?: LinkStatusValue) => Promise<PaginatedResponse<T>>;
  get: (id: number) => Promise<T>;
  create: (payload: Record<string, unknown>) => Promise<T>;
  update: (id: number, payload: Record<string, unknown>) => Promise<T>;
  remove: (id: number) => Promise<{ message: string }>;
  setStatus?: (id: number, status: boolean) => Promise<{ message: string }>;
  rowId: (row: T) => number;
  /** Column renderers. */
  fieldSpecs: PoolFieldSpec[];
  extraColumns: Column<T>[];
  /** Initial form values. */
  emptyForm: Record<string, unknown>;
  /** Transform form → payload before submit. */
  toPayload: (form: Record<string, unknown>) => Record<string, unknown>;
  /** Hydrate form from a fetched row. */
  fromRow: (row: T) => Record<string, unknown>;
  hasStatus: boolean;
}

/**
 * Shared implementation for POOL modules (About / Services / Impacts):
 * global rows linked to sites via companiesInfo_id[] with site multi-select.
 */
export function PoolModulePage<T extends { image: string; status: boolean; company_infos?: { companiesInfo_id: number; company_name: string }[] }>(
  config: PoolModuleConfig<T>,
) {
  return function PoolPage() {
    const { hasPermission } = usePermissions();
    const { sites, selectedCompanyId } = useCompanyScope();
    const toast = useToast();

    // Owning-company name for a linked site (parity: legacy "Companies" column).
    const siteOwnerName = useCallback(
      (siteId: number): string => {
        const site = sites.find((s) => s.companiesInfo_id === siteId);
        return site?.companies?.[0]?.name ?? '';
      },
      [sites],
    );

    const [rows, setRows] = useState<T[]>([]);
    const [meta, setMeta] = useState<PaginationMeta | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    // 'linked' is the default view; 'unlinked' surfaces rows kept via
    // "Keep content (unlink)" on site delete.
    const [linkStatus, setLinkStatus] = useState<LinkStatusValue>('linked');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<Record<string, unknown>>(config.emptyForm);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    const [deleteTarget, setDeleteTarget] = useState<T | null>(null);

    const load = useCallback(async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await config.list(selectedCompanyId, { page: currentPage, perPage }, linkStatus);
        setRows(result.data);
        setMeta(result.meta);
      } catch (err) {
        setError(normalizeApiError(err).message);
      } finally {
        setLoading(false);
      }
    }, [config, selectedCompanyId, currentPage, perPage, linkStatus]);

    useEffect(() => {
      void load();
    }, [load]);

    // Filter reset: a new company scope invalidates the current page —
    // forcefully snap back to page 1 so we never request a page that no
    // longer exists in the new scope.
    useEffect(() => {
      setCurrentPage(1);
    }, [selectedCompanyId]);

    // Same for the link-status filter: the new view's page 1 is the only
    // safe page (row sets differ between linked/unlinked/all).
    const changeLinkStatus = (next: LinkStatusValue) => {
      setLinkStatus(next);
      setCurrentPage(1);
    };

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
        list.map((r) => (config.rowId(r) === config.rowId(row) ? { ...r, status: next } : r)),
      );
      try {
        await config.setStatus(config.rowId(row), next);
        await load(); // sibling deactivation / active guards are server-side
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

    const selectedSiteIds = (form.companiesInfo_id as number[]) ?? [];
    const toggleSite = (siteId: number, checked: boolean) => {
      setForm((f) => ({
        ...f,
        companiesInfo_id: checked
          ? [...((f.companiesInfo_id as number[]) ?? []), siteId]
          : (((f.companiesInfo_id as number[]) ?? []).filter((id) => id !== siteId)),
      }));
    };

    const columns: Column<T>[] = useMemo(
      () => [
        ...config.fieldSpecs.map((spec) => ({
          key: spec.name,
          header: spec.label,
          render: (row: T) => {
            const value = (row as Record<string, unknown>)[spec.name];
            if (typeof value === 'string' && value.length > 60) {
              return `${value.slice(0, 60)}…`;
            }
            return String(value ?? '');
          },
          sortValue: (row: T) => {
            const value = (row as Record<string, unknown>)[spec.name];
            return typeof value === 'number' ? value : String(value ?? '');
          },
          searchValue: (row: T) => String((row as Record<string, unknown>)[spec.name] ?? ''),
        })),
        ...config.extraColumns,
        {
          key: 'companies',
          header: 'Companies',
          render: (row) =>
            row.company_infos?.length
              ? [...new Set(row.company_infos.map((s) => siteOwnerName(s.companiesInfo_id)))]
                  .join(', ') || '—'
              : '—',
          searchValue: (row) =>
            [...new Set((row.company_infos ?? []).map((s) => siteOwnerName(s.companiesInfo_id)))]
              .join(' ') ?? '',
        },
        {
          key: 'sites',
          header: 'Company Info',
          render: (row) =>
            row.company_infos?.map((s) => s.company_name).join(', ') || '—',
          searchValue: (row) => row.company_infos?.map((s) => s.company_name).join(' ') ?? '',
        },
        {
          key: 'image',
          header: 'Image',
          render: (row) => (
            <img
              src={resolveImageUrl(row.image)}
              alt={config.singular}
              className="vp-image-thumb"
              style={{ width: 60, height: 40 }}
            />
          ),
        },
        ...(config.hasStatus
          ? [
              {
                key: 'status',
                header: 'Status',
                render: (row: T) =>
                  hasPermission(config.permissions.edit) ? (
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
      [rows, config, hasPermission],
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
          toolbar={
            <label className="vp-link-filter">
              <span className="vp-hint">Show</span>
              <select
                className="vp-input vp-select"
                value={linkStatus}
                onChange={(e) => changeLinkStatus(e.target.value as LinkStatusValue)}
                aria-label="Filter by link status"
              >
                <option value="linked">Linked</option>
                <option value="unlinked">Unlinked</option>
                <option value="all">All</option>
              </select>
            </label>
          }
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

            {config.fieldSpecs.map((spec) =>
              spec.type === 'textarea' ? (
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
              ) : (
                <FormField
                  key={spec.name}
                  label={spec.label}
                  required={spec.required}
                  type={spec.type === 'number' ? 'number' : 'text'}
                  value={String(form[spec.name] ?? '')}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      [spec.name]: spec.type === 'number' ? e.target.value : e.target.value,
                    }))
                  }
                  error={fieldErrors[spec.name]}
                  hint={spec.hint}
                  disabled={submitting}
                />
              ),
            )}

            <ImageUpload
              module={config.uploadModule}
              value={(form.image as string) || null}
              onChange={(path) => setForm((f) => ({ ...f, image: path }))}
              label="Image"
              required={editingId === null}
              error={fieldErrors.image}
              disabled={submitting}
            />

            <div className="vp-field">
              <span className="vp-label">
                Company Info Sites <span className="vp-required">*</span>
              </span>
              <div className="vp-accordion">
                {sites.length === 0 && (
                  <p className="vp-hint" style={{ padding: 10 }}>No company info sites available.</p>
                )}
                {sites.map((site) => (
                  <label key={site.companiesInfo_id} className="vp-check" style={{ padding: '6px 14px' }}>
                    <input
                      type="checkbox"
                      checked={selectedSiteIds.includes(site.companiesInfo_id)}
                      onChange={(e) => toggleSite(site.companiesInfo_id, e.target.checked)}
                      disabled={submitting}
                    />
                    <span>{site.company_name}</span>
                  </label>
                ))}
              </div>
              {fieldErrors.companiesInfo_id && (
                <p className="vp-field-message" role="alert">{fieldErrors.companiesInfo_id}</p>
              )}
            </div>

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
