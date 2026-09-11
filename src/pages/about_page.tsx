import { api } from '@/api';
import { PoolModulePage } from '@/components/pool_module_page';
import type { About } from '@/types/api';

export default PoolModulePage<About>({
  title: 'About',
  subtitle: 'Company descriptions shared across sites — one active per site.',
  singular: 'About',
  permissions: { view: 'view about', add: 'add about', edit: 'edit about', remove: 'delete about' },
  uploadModule: 'about',
  list: (companyId, pagination, linkStatus) => api.about.list(companyId, pagination, linkStatus),
  get: (id) => api.about.get(id),
  create: (payload) => api.about.create(payload),
  update: (id, payload) => api.about.update(id, payload),
  remove: (id) => api.about.remove(id),
  setStatus: (id, status) => api.about.setStatus(id, status),
  rowId: (row) => row.about_id,
  fieldSpecs: [
    { name: 'text', label: 'Text', type: 'textarea', required: true },
  ],
  extraColumns: [],
  emptyForm: { text: '', image: '', status: false, companiesInfo_id: [] },
  toPayload: (form) => ({
    text: form.text,
    image: form.image,
    status: form.status ?? false,
    companiesInfo_id: form.companiesInfo_id ?? [],
  }),
  fromRow: (row) => ({
    text: row.text,
    image: row.image,
    status: row.status,
    companiesInfo_id: (row.company_infos ?? []).map((s) => s.companiesInfo_id),
  }),
  hasStatus: true,
});
