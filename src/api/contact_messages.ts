import { apiClient, listParams, type CompanyScopeValue, type PaginationParams } from './client';
import type { ContactMessage, ContactMessageStatus, PaginatedResponse } from '@/types/api';

/**
 * Contact Messages (admin inbox) domain — read + status + delete only.
 * Public site submission is intentionally NOT handled by this API
 * (legacy parity): the inbox has no create/edit route.
 */
export const contactMessagesApi = {
  list(companyId?: CompanyScopeValue, pagination?: PaginationParams): Promise<PaginatedResponse<ContactMessage>> {
    return apiClient
      .get('/contact-messages', { params: listParams(companyId, pagination) })
      .then((r) => r.data);
  },
  get(id: number): Promise<ContactMessage> {
    return apiClient.get(`/contact-messages/${id}`).then((r) => r.data);
  },
  setStatus(id: number, status: ContactMessageStatus): Promise<{ message: string }> {
    return apiClient.patch(`/contact-messages/${id}/status`, { status }).then((r) => r.data);
  },
  remove(id: number): Promise<{ message: string }> {
    return apiClient.delete(`/contact-messages/${id}`).then((r) => r.data);
  },
};
