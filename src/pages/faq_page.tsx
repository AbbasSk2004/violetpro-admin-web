import { api } from '@/api';
import { SiteModulePage } from '@/components/site_module_page';
import type { Faq } from '@/types/api';

export default SiteModulePage<Faq>({
  title: 'FAQ',
  subtitle: 'Frequently asked questions per company info site.',
  singular: 'FAQ',
  permissions: { view: 'view faq', add: 'add faq', edit: 'edit faq', remove: 'delete faq' },
  uploadModule: 'gallery', // unused: FAQ has no image
  list: (companyId, pagination) => api.faq.list(companyId, pagination),
  get: (id) => api.faq.get(id),
  create: (payload) => api.faq.create(payload),
  update: (id, payload) => api.faq.update(id, payload),
  remove: (id) => api.faq.remove(id),
  setStatus: (id, status) => api.faq.setStatus(id, status),
  rowId: (row) => row.faq_id,
  rowSiteId: (row) => row.companiesInfo_id,
  fieldSpecs: [
    { name: 'companiesInfo_id', label: 'Company Info', type: 'text', required: true },
    { name: 'question', label: 'Question', type: 'text', required: true },
    { name: 'answer', label: 'Answer', type: 'textarea', required: true },
  ],
  extraColumns: [
    {
      key: 'question',
      header: 'Question',
      render: (row) => row.question,
      sortValue: (row) => row.question,
      searchValue: (row) => row.question,
    },
    {
      key: 'answer',
      header: 'Answer',
      render: (row) => (row.answer.length > 60 ? `${row.answer.slice(0, 60)}…` : row.answer),
      sortValue: (row) => row.answer,
      searchValue: (row) => row.answer,
    },
  ],
  emptyForm: { companiesInfo_id: '', question: '', answer: '', status: false },
  toPayload: (form) => ({
    companiesInfo_id: Number(form.companiesInfo_id),
    question: form.question,
    answer: form.answer,
    status: form.status ?? false,
  }),
  fromRow: (row) => ({
    companiesInfo_id: row.companiesInfo_id,
    question: row.question,
    answer: row.answer,
    status: row.status,
  }),
  hasStatus: true,
  hasImage: false,
});
