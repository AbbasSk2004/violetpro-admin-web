import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { Mission, PaginatedResponse } from '@/types/api';

/** Mission (site-scoped) domain — rows carry companiesinfo_id. */
export const missionApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<Mission>> {
    return apiClient
      .get('/mission', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<Mission> {
    return apiClient.get(`/mission/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Mission> {
    return apiClient.post('/mission', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Mission> {
    return apiClient.put(`/mission/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/mission/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/mission/${id}/status`, { status }).then((r) => r.data);
  },
};
