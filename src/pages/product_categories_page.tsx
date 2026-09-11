import { api } from '@/api';
import { SiteModulePage } from '@/components/site_module_page';
import type { ProductCategory } from '@/types/api';

export default SiteModulePage<ProductCategory>({
  title: 'Product Categories',
  subtitle: 'Categories per company info site — must match their site.',
  singular: 'Category',
  permissions: {
    view: 'view product_categories',
    add: 'add product_categories',
    edit: 'edit product_categories',
    remove: 'delete product_categories',
  },
  uploadModule: 'product-categories',
  list: (companyId, pagination) => api.productCategories.list(companyId, pagination),
  get: (id) => api.productCategories.get(id),
  create: (payload) => api.productCategories.create(payload),
  update: (id, payload) => api.productCategories.update(id, payload),
  remove: (id) => api.productCategories.remove(id),
  setStatus: (id, status) => api.productCategories.setStatus(id, status),
  rowId: (row) => row.category_id,
  rowSiteId: (row) => row.companiesinfo_id,
  fieldSpecs: [
    { name: 'companiesinfo_id', label: 'Company Info', type: 'text', required: true },
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'description', label: 'Description', type: 'textarea', required: true },
  ],
  extraColumns: [
    {
      key: 'title',
      header: 'Title',
      render: (row) => row.title,
      sortValue: (row) => row.title,
      searchValue: (row) => row.title,
    },
    {
      key: 'products_count',
      header: 'Products',
      render: (row) => row.products_count ?? '—',
      sortValue: (row) => row.products_count ?? 0,
    },
  ],
  emptyForm: { companiesinfo_id: '', title: '', description: '', image: '', status: false },
  toPayload: (form) => ({
    companiesinfo_id: Number(form.companiesinfo_id),
    title: form.title,
    description: form.description || null,
    image: form.image,
    status: form.status ?? false,
  }),
  fromRow: (row) => ({
    companiesinfo_id: row.companiesinfo_id,
    title: row.title,
    description: row.description ?? '',
    image: row.image,
    status: row.status,
  }),
  hasStatus: true,
  hasImage: true,
  imageLabel: 'Category Image',
  legacyProductCategory: true,
});
