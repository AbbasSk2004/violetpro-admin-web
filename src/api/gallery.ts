import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { GalleryItem, PaginatedResponse } from '@/types/api';

/** Gallery (site-scoped, no status) domain — rows carry companiesinfo_id. */
export const galleryApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<GalleryItem>> {
    return apiClient
      .get('/gallery', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<GalleryItem> {
    return apiClient.get(`/gallery/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<GalleryItem> {
    return apiClient.post('/gallery', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<GalleryItem> {
    return apiClient.put(`/gallery/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/gallery/${id}`).then((r) => r.data);
  },
};
