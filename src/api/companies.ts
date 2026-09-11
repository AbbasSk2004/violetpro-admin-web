import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { Company, PaginatedResponse } from '@/types/api';

/** Companies domain — tenant companies; delete is guarded server-side. */
export const companiesApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<Company>> {
    return apiClient
      .get('/companies', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  /** Full unpaginated list (selector/dropdown consumers; capped at 500 server-side). */
  async listAll(companyId?: CompanyScopeValue): Promise<Company[]> {
    return (await this.list(companyId, { perPage: 500 })).data;
  },
  get(id: number): Promise<Company> {
    return apiClient.get(`/companies/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Company> {
    return apiClient.post('/companies', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Company> {
    return apiClient.put(`/companies/${id}`, payload).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/companies/${id}/status`, { status }).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/companies/${id}`).then((r) => r.data);
  },
};
