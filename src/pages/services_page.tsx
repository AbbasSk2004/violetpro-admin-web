import { api } from '@/api';
import { PoolModulePage } from '@/components/pool_module_page';
import type { Service } from '@/types/api';

export default PoolModulePage<Service>({
  title: 'Services',
  subtitle: 'Shared service cards — each site must keep at least one active.',
  singular: 'Service',
  permissions: { view: 'view service', add: 'add service', edit: 'edit service', remove: 'delete service' },
  uploadModule: 'services',
  list: (companyId, pagination, linkStatus) => api.services.list(companyId, pagination, linkStatus),
  get: (id) => api.services.get(id),
  create: (payload) => api.services.create(payload),
  update: (id, payload) => api.services.update(id, payload),
  remove: (id) => api.services.remove(id),
  setStatus: (id, status) => api.services.setStatus(id, status),
  rowId: (row) => row.services_id,
  fieldSpecs: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'sub_title', label: 'Sub Title', type: 'text', required: true },
  ],
  extraColumns: [],
  emptyForm: { title: '', sub_title: '', image: '', status: false, companiesInfo_id: [] },
  toPayload: (form) => ({
    title: form.title,
    sub_title: form.sub_title,
    image: form.image,
    status: form.status ?? false,
    companiesInfo_id: form.companiesInfo_id ?? [],
  }),
  fromRow: (row) => ({
    title: row.title,
    sub_title: row.sub_title,
    image: row.image,
    status: row.status,
    companiesInfo_id: (row.company_infos ?? []).map((s) => s.companiesInfo_id),
  }),
  hasStatus: true,
});
