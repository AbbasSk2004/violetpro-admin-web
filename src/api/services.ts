import { apiClient, listParams, type CompanyScopeValue, type LinkStatusValue, type PaginationParams } from './client';
import type { Service, PaginatedResponse } from '@/types/api';

/** Services (pool) domain — global rows linked to sites via companiesInfo_id[]. */
export const servicesApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams, linkStatus?: LinkStatusValue): Promise<PaginatedResponse<Service>> {
    return apiClient
      .get('/services', { params: listParams(companyId, pagination, linkStatus) })
      .then((r) => r.data);
  },
  /** Full unpaginated list (dashboard stat consumers; capped at 500 server-side). */
  async listAll(companyId?: CompanyScopeValue): Promise<Service[]> {
    return (await this.list(companyId, { perPage: 500 })).data;
  },
  get(id: number): Promise<Service> {
    return apiClient.get(`/services/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Service> {
    return apiClient.post('/services', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Service> {
    return apiClient.put(`/services/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/services/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/services/${id}/status`, { status }).then((r) => r.data);
  },
};
