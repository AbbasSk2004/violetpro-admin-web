import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { Faq, PaginatedResponse } from '@/types/api';

/** FAQ (site-scoped) domain — rows carry companiesInfo_id (capital I). */
export const faqApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<Faq>> {
    return apiClient
      .get('/faq', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<Faq> {
    return apiClient.get(`/faq/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Faq> {
    return apiClient.post('/faq', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Faq> {
    return apiClient.put(`/faq/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/faq/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/faq/${id}/status`, { status }).then((r) => r.data);
  },
};
