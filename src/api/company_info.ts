import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { CompanyInfo, PaginatedResponse } from '@/types/api';

/** Company Info (sites) domain — one active site per company (server rule). */
export const companyInfoApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<CompanyInfo>> {
    return apiClient
      .get('/company-info', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  /** Full unpaginated list (selector consumers; capped at 500 server-side). */
  async listAll(companyId?: CompanyScopeValue): Promise<CompanyInfo[]> {
    return (await this.list(companyId, { perPage: 500 })).data;
  },
  get(id: number): Promise<CompanyInfo> {
    return apiClient.get(`/company-info/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<CompanyInfo> {
    return apiClient.post('/company-info', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<CompanyInfo> {
    return apiClient.put(`/company-info/${id}`, payload).then((r) => r.data);
  },
  /** `content=delete` sweeps the site's shared About/Service/Impact rows; `keep` (default) unlinks them. */
  remove(id: number, content: 'delete' | 'keep' = 'keep'): Promise<{ message: string }> {
    return apiClient.delete(`/company-info/${id}`, { params: { content } }).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/company-info/${id}/status`, { status }).then((r) => r.data);
  },
};
