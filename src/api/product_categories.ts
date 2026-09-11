import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { ProductCategory, PaginatedResponse } from '@/types/api';

/** Product Categories (site-scoped) domain — rows carry companiesinfo_id. */
export const productCategoriesApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<ProductCategory>> {
    return apiClient
      .get('/product-categories', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  /** Full unpaginated list (product-form category dropdown; capped at 500 server-side). */
  async listAll(companyId?: CompanyScopeValue): Promise<ProductCategory[]> {
    return (await this.list(companyId, { perPage: 500 })).data;
  },
  get(id: number): Promise<ProductCategory> {
    return apiClient.get(`/product-categories/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<ProductCategory> {
    return apiClient.post('/product-categories', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<ProductCategory> {
    return apiClient.put(`/product-categories/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/product-categories/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: boolean): Promise<{ message: string }> {
    return apiClient.patch(`/product-categories/${id}/status`, { status }).then((r) => r.data);
  },
};
