import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { Product, PaginatedResponse } from '@/types/api';

/** Products (site-scoped) domain — rows carry companiesinfo_id + sub-images. */
export const productsApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<Product>> {
    return apiClient
      .get('/products', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<Product> {
    return apiClient.get(`/products/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Product> {
    return apiClient.post('/products', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Product> {
    return apiClient.put(`/products/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/products/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/products/${id}/status`, { status }).then((r) => r.data);
  },
};
