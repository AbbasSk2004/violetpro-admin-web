import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '@/api';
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
import type { Product, ProductCategory, PaginationMeta } from '@/types/api';

interface ProductFormState {
  companiesinfo_id: number | '';
  category_id: number | '';
  title: string;
  products_name: string;
  description: string;
  image: string;
  sub_image_1: string;
  sub_image_2: string;
  sub_image_3: string;
  status: boolean;
}

const emptyForm: ProductFormState = {
  companiesinfo_id: '',
  category_id: '',
  title: '',
  products_name: '',
  description: '',
  image: '',
  sub_image_1: '',
  sub_image_2: '',
  sub_image_3: '',
  status: false,
};

export default function ProductsPage() {
  const { hasPermission } = usePermissions();
  const { sites, selectedCompanyId } = useCompanyScope();
  const toast = useToast();

  const [rows, setRows] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Legacy products.php: the products list is server-paginated and honors
  // the company selector; the category options need the FULL list for the
  // site-scoped dropdown, so they use listAll (getProducts*Filter /
  // getProductCategory*Filter).
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [products, cats] = await Promise.all([
        api.products.list(selectedCompanyId, { page: currentPage, perPage }),
        api.productCategories.listAll(selectedCompanyId),
      ]);
      setRows(products.data);
      setMeta(products.meta);
      setCategories(cats);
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

  // Categories are filtered to the selected site — the backend rejects
  // cross-site categories ("must belong to this Company Info").
  const categoriesForSite = useMemo(
    () =>
      form.companiesinfo_id === ''
        ? []
        : categories.filter((c) => c.companiesinfo_id === Number(form.companiesinfo_id)),
    [categories, form.companiesinfo_id],
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = async (product: Product) => {
    setEditing(product);
    setFormError(null);
    setFieldErrors({});
    const base: ProductFormState = {
      companiesinfo_id: product.companiesinfo_id,
      category_id: product.category_id,
      title: product.title,
      products_name: product.products_name,
      description: product.description,
      image: product.image,
      sub_image_1: product.images?.sub_image_1 ?? '',
      sub_image_2: product.images?.sub_image_2 ?? '',
      sub_image_3: product.images?.sub_image_3 ?? '',
      status: product.status,
    };
    setForm(base);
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
        category_id: Number(form.category_id),
        title: form.title,
        products_name: form.products_name,
        description: form.description,
        image: form.image,
        sub_image_1: form.sub_image_1 || null,
        sub_image_2: form.sub_image_2 || null,
        sub_image_3: form.sub_image_3 || null,
        status: form.status,
      };
      if (editing) {
        await api.products.update(editing.products_id, payload);
        toast.success('Product updated successfully');
      } else {
        await api.products.create(payload);
        toast.success('Product added successfully');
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

  const toggleStatus = async (product: Product, next: boolean) => {
    const previous = rows;
    setRows((list) =>
      list.map((p) => (p.products_id === product.products_id ? { ...p, status: next } : p)),
    );
    try {
      await api.products.setStatus(product.products_id, next);
      await load();
    } catch (err) {
      setRows(previous);
      toast.error(normalizeApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.products.remove(deleteTarget.products_id);
      toast.success('Product deleted successfully');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(normalizeApiError(err).message);
      setDeleteTarget(null);
    }
  };

  const columns: Column<Product>[] = [
    {
      key: 'site',
      header: 'Company Info',
      render: (row) => siteName(row.companiesinfo_id),
      sortValue: (row) => siteName(row.companiesinfo_id),
      searchValue: (row) => siteName(row.companiesinfo_id),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => row.category?.title ?? '—',
      sortValue: (row) => row.category?.title ?? '',
      searchValue: (row) => row.category?.title ?? '',
    },
    {
      key: 'title',
      header: 'Title',
      render: (row) => row.title,
      sortValue: (row) => row.title,
      searchValue: (row) => row.title,
    },
    {
      key: 'products_name',
      header: 'Product Name',
      render: (row) => row.products_name,
      sortValue: (row) => row.products_name,
      searchValue: (row) => `${row.products_name} ${row.title}`,
    },
    {
      key: 'image',
      header: 'Main Image',
      render: (row) => (
        <img
          src={resolveImageUrl(row.image)}
          alt={row.products_name}
          className="vp-image-thumb"
          style={{ width: 60, height: 40 }}
        />
      ),
    },
    {
      key: 'sub_images',
      header: 'Sub Images',
      render: (row) => {
        const subs = [
          row.images?.sub_image_1,
          row.images?.sub_image_2,
          row.images?.sub_image_3,
        ].filter((s): s is string => Boolean(s));
        if (subs.length === 0) return '—';
        return (
          <span className="vp-subimages" style={{ display: 'inline-flex', gap: 4 }}>
            {subs.map((sub, i) => (
              <img
                key={`${sub}-${i}`}
                src={resolveImageUrl(sub)}
                alt={`Sub ${i + 1}`}
                className="vp-image-thumb"
                style={{ width: 34, height: 24 }}
              />
            ))}
          </span>
        );
      },
      searchValue: (row) =>
        [row.images?.sub_image_1, row.images?.sub_image_2, row.images?.sub_image_3]
          .filter(Boolean)
          .join(' ') ?? '',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        hasPermission('edit products') ? (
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
          {hasPermission('edit products') && (
            <button
              type="button"
              className="vp-btn-icon"
              title="Edit product"
              aria-label={`Edit ${row.products_name}`}
              onClick={() => void openEdit(row)}
            >
              ✎
            </button>
          )}
          {hasPermission('delete products') && (
            <button
              type="button"
              className="vp-btn-icon vp-btn-icon-danger"
              title="Delete product"
              aria-label={`Delete ${row.products_name}`}
              onClick={() => setDeleteTarget(row)}
            >
              🗑
            </button>
          )}
        </>
      ),
    },
  ];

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
          <h1 className="vp-page-title">Products</h1>
          <p className="vp-page-subtitle">
            Products per site — category must belong to the same site; a site
            must keep at least one active product.
          </p>
        </div>
        {hasPermission('add products') && (
          <button type="button" className="vp-btn vp-btn-gold" onClick={openCreate}>
            + Add Product
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={visibleRows}
        rowKey={(row) => row.products_id}
        loading={loading}
        emptyMessage="No products found."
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
        title={editing ? `Edit Product — ${editing.products_name}` : 'Add Product'}
        onClose={() => setModalOpen(false)}
        wide
      >
        <form onSubmit={submit} noValidate>
          {formError && (
            <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
          )}

          <div className="vp-two-col">
            <SelectField
              label="Company Info"
              required
              value={form.companiesinfo_id}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  companiesinfo_id: e.target.value === '' ? '' : Number(e.target.value),
                  category_id: '',
                }))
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

            <SelectField
              label="Category"
              required
              value={form.category_id}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  category_id: e.target.value === '' ? '' : Number(e.target.value),
                }))
              }
              error={fieldErrors.category_id}
              hint={
                form.companiesinfo_id === ''
                  ? 'Select a Company Info site first.'
                  : undefined
              }
              disabled={submitting || form.companiesinfo_id === ''}
            >
              <option value="">
                {form.companiesinfo_id === '' ? '—' : 'Select a category…'}
              </option>
              {categoriesForSite.map((category) => (
                <option key={category.category_id} value={category.category_id}>
                  {category.title}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="vp-two-col">
            <FormField
              label="Title"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              error={fieldErrors.title}
              disabled={submitting}
            />
            <FormField
              label="Product Name"
              required
              value={form.products_name}
              onChange={(e) => setForm((f) => ({ ...f, products_name: e.target.value }))}
              error={fieldErrors.products_name}
              disabled={submitting}
            />
          </div>

          <TextAreaField
            label="Description"
            required
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            error={fieldErrors.description}
            disabled={submitting}
          />

          <ImageUpload
            module="products"
            companyInfoId={
              form.companiesinfo_id === '' ? undefined : Number(form.companiesinfo_id)
            }
            value={form.image || null}
            onChange={(path) => setForm((f) => ({ ...f, image: path }))}
            label="Main Image"
            required={!editing}
            error={fieldErrors.image}
            disabled={submitting}
          />

          <div className="vp-two-col">
            <ImageUpload
              module="products"
              companyInfoId={
                form.companiesinfo_id === '' ? undefined : Number(form.companiesinfo_id)
              }
              value={form.sub_image_1 || null}
              onChange={(path) => setForm((f) => ({ ...f, sub_image_1: path }))}
              label="Sub Image 1"
              disabled={submitting}
            />
            <ImageUpload
              module="products"
              companyInfoId={
                form.companiesinfo_id === '' ? undefined : Number(form.companiesinfo_id)
              }
              value={form.sub_image_2 || null}
              onChange={(path) => setForm((f) => ({ ...f, sub_image_2: path }))}
              label="Sub Image 2"
              disabled={submitting}
            />
            <ImageUpload
              module="products"
              companyInfoId={
                form.companiesinfo_id === '' ? undefined : Number(form.companiesinfo_id)
              }
              value={form.sub_image_3 || null}
              onChange={(path) => setForm((f) => ({ ...f, sub_image_3: path }))}
              label="Sub Image 3"
              disabled={submitting}
            />
          </div>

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
              {submitting ? 'Saving…' : editing ? 'Update Product' : 'Add Product'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        message={`Delete product "${deleteTarget?.products_name}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
