import { apiClient, listParams, type CompanyScopeValue, type LinkStatusValue, type PaginationParams } from './client';
import type { Impact, PaginatedResponse } from '@/types/api';

/** Impacts (pool) domain — global rows linked to sites via companiesInfo_id[]. */
export const impactsApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams, linkStatus?: LinkStatusValue): Promise<PaginatedResponse<Impact>> {
    return apiClient
      .get('/impacts', { params: listParams(companyId, pagination, linkStatus) })
      .then((r) => r.data);
  },
  /** Full unpaginated list (dashboard stat consumers; capped at 500 server-side). */
  async listAll(companyId?: CompanyScopeValue): Promise<Impact[]> {
    return (await this.list(companyId, { perPage: 500 })).data;
  },
  get(id: number): Promise<Impact> {
    return apiClient.get(`/impacts/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Impact> {
    return apiClient.post('/impacts', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Impact> {
    return apiClient.put(`/impacts/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/impacts/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/impacts/${id}/status`, { status }).then((r) => r.data);
  },
};
