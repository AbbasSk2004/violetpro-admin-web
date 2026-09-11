import { apiClient, listParams, type CompanyScopeValue, type LinkStatusValue, type PaginationParams } from './client';
import type { About, PaginatedResponse } from '@/types/api';

/** About (pool) domain — global rows linked to sites via companiesInfo_id[]. */
export const aboutApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams, linkStatus?: LinkStatusValue): Promise<PaginatedResponse<About>> {
    return apiClient
      .get('/about', { params: listParams(companyId, pagination, linkStatus) })
      .then((r) => r.data);
  },
  get(id: number): Promise<About> {
    return apiClient.get(`/about/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<About> {
    return apiClient.post('/about', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<About> {
    return apiClient.put(`/about/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/about/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/about/${id}/status`, { status }).then((r) => r.data);
  },
};
