import { api } from '@/api';
import { PoolModulePage } from '@/components/pool_module_page';
import type { Impact } from '@/types/api';

export default PoolModulePage<Impact>({
  title: 'Impacts',
  subtitle: 'Impact counters — each site must keep at least one active.',
  singular: 'Impact',
  permissions: { view: 'view impact', add: 'add impact', edit: 'edit impact', remove: 'delete impact' },
  uploadModule: 'impacts',
  list: (companyId, pagination, linkStatus) => api.impacts.list(companyId, pagination, linkStatus),
  get: (id) => api.impacts.get(id),
  create: (payload) => api.impacts.create(payload),
  update: (id, payload) => api.impacts.update(id, payload),
  remove: (id) => api.impacts.remove(id),
  setStatus: (id, status) => api.impacts.setStatus(id, status),
  rowId: (row) => row.impacts_id,
  fieldSpecs: [
    { name: 'impact_name', label: 'Impact Name', type: 'text', required: true },
    { name: 'number', label: 'Number', type: 'number', required: true, hint: 'Legacy default range: 1–1000 (API accepts any integer ≥ 0).' },
  ],
  extraColumns: [],
  emptyForm: { impact_name: '', number: '', image: '', status: false, companiesInfo_id: [] },
  toPayload: (form) => ({
    impact_name: form.impact_name,
    number: form.number === '' ? undefined : Number(form.number),
    image: form.image,
    status: form.status ?? false,
    companiesInfo_id: form.companiesInfo_id ?? [],
  }),
  fromRow: (row) => ({
    impact_name: row.impact_name,
    number: String(row.number),
    image: row.image,
    status: row.status,
    companiesInfo_id: (row.company_infos ?? []).map((s) => s.companiesInfo_id),
  }),
  hasStatus: true,
});
