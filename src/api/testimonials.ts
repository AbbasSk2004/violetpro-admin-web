import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { PaginatedResponse, Testimonial, TestimonialStatus } from '@/types/api';

/**
 * Testimonials (Communication) domain — full CRUD plus the moderation
 * toggle. Rows carry a lowercase `companiesinfo_id` and a derived owner
 * `company_id` (stamped by the model's creating hook).
 */
export const testimonialsApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<Testimonial>> {
    return apiClient
      .get('/testimonials', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<Testimonial> {
    return apiClient.get(`/testimonials/${id}`).then((r) => r.data);
  },
  create(payload: Record<string, unknown>): Promise<Testimonial> {
    return apiClient.post('/testimonials', payload).then((r) => r.data);
  },
  update(id: number, payload: Record<string, unknown>): Promise<Testimonial> {
    return apiClient.put(`/testimonials/${id}`, payload).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/testimonials/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: TestimonialStatus): Promise<{ message: string }> {
    return apiClient.patch(`/testimonials/${id}/status`, { status }).then((r) => r.data);
  },
};
