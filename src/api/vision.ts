import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { Vision, PaginatedResponse } from '@/types/api';

/** Vision (site-scoped) domain — rows carry companiesinfo_id. */
export const visionApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<Vision>> {
    return apiClient
      .get('/vision', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<Vision> {
    return apiClient.get(`/vision/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Vision> {
    return apiClient.post('/vision', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Vision> {
    return apiClient.put(`/vision/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/vision/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/vision/${id}/status`, { status }).then((r) => r.data);
  },
};
