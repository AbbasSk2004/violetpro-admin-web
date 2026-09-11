import { api } from '@/api';
import { SiteModulePage } from '@/components/site_module_page';
import type { Mission } from '@/types/api';

export default SiteModulePage<Mission>({
  title: 'Mission',
  subtitle: 'Mission statements per company info site.',
  singular: 'Mission',
  permissions: { view: 'view mission', add: 'add mission', edit: 'edit mission', remove: 'delete mission' },
  uploadModule: 'mission',
  list: (companyId, pagination) => api.mission.list(companyId, pagination),
  get: (id) => api.mission.get(id),
  create: (payload) => api.mission.create(payload),
  update: (id, payload) => api.mission.update(id, payload),
  remove: (id) => api.mission.remove(id),
  setStatus: (id, status) => api.mission.setStatus(id, status),
  rowId: (row) => row.mission_id,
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
      key: 'description',
      header: 'Description',
      render: (row) => (row.description.length > 60 ? `${row.description.slice(0, 60)}…` : row.description),
      sortValue: (row) => row.description,
      searchValue: (row) => row.description,
    },
  ],
  emptyForm: { companiesinfo_id: '', title: '', description: '', image: '', status: false },
  toPayload: (form) => ({
    companiesinfo_id: Number(form.companiesinfo_id),
    title: form.title,
    description: form.description,
    image: form.image,
    status: form.status ?? false,
  }),
  fromRow: (row) => ({
    companiesinfo_id: row.companiesinfo_id,
    title: row.title,
    description: row.description,
    image: row.image,
    status: row.status,
  }),
  hasStatus: true,
  hasImage: true,
  showCompanyColumn: true,
});
