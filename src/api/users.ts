import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { User, PaginatedResponse } from '@/types/api';

/** Users domain — CRUD + pivot (companies/permissions) management. */
export const usersApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<User>> {
    return apiClient
      .get('/users', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  /** Full unpaginated list (permission-catalog consumers; capped at 500 server-side). */
  async listAll(companyId?: CompanyScopeValue): Promise<User[]> {
    return (await this.list(companyId, { perPage: 500 })).data;
  },
  get(id: number): Promise<User> {
    return apiClient.get(`/users/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<User> {
    return apiClient.post('/users', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<User> {
    return apiClient.put(`/users/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/users/${id}`).then((r) => r.data);
  },
};
