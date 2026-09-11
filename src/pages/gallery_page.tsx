import { api } from '@/api';
import { SiteModulePage } from '@/components/site_module_page';
import type { GalleryItem } from '@/types/api';

export default SiteModulePage<GalleryItem>({
  title: 'Gallery',
  subtitle: 'Gallery images per company info site. No status toggle.',
  singular: 'Gallery Image',
  permissions: { view: 'view gallery', add: 'add gallery', edit: 'edit gallery', remove: 'delete gallery' },
  uploadModule: 'gallery',
  list: (companyId, pagination) => api.gallery.list(companyId, pagination),
  get: (id) => api.gallery.get(id),
  create: (payload) => api.gallery.create(payload),
  update: (id, payload) => api.gallery.update(id, payload),
  remove: (id) => api.gallery.remove(id),
  rowId: (row) => row.gallery_id,
  rowSiteId: (row) => row.companiesinfo_id,
  fieldSpecs: [
    { name: 'companiesinfo_id', label: 'Company Info', type: 'text', required: true },
    { name: 'title', label: 'Title', type: 'text', required: true },
  ],
  extraColumns: [
    {
      key: 'title',
      header: 'Title',
      render: (row) => row.title,
      sortValue: (row) => row.title,
      searchValue: (row) => row.title,
    },
  ],
  emptyForm: { companiesinfo_id: '', title: '', image: '' },
  toPayload: (form) => ({
    companiesinfo_id: Number(form.companiesinfo_id),
    title: form.title,
    image: form.image,
  }),
  fromRow: (row) => ({
    companiesinfo_id: row.companiesinfo_id,
    title: row.title,
    image: row.image,
  }),
  hasStatus: false,
  hasImage: true,
  imageLabel: 'Gallery Image',
});
