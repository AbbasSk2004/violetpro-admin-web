import { apiClient } from './client';
import type { UploadModule } from '@/config/constants';
import type { UploadResponse } from '@/types/api';

/**
 * Uploads domain — step 1 of the two-step image flow.
 * `POST /api/uploads` returns a `path`, which callers then submit as the
 * resource's `image` field in its own store/update call.
 */
export const uploadsApi = {
  store(module: UploadModule, file: File, companyInfoId?: number): Promise<UploadResponse> {
    const form = new FormData();
    form.append('module', module);
    if (companyInfoId !== undefined) {
      form.append('companyInfo_id', String(companyInfoId));
    }
    form.append('file', file);
    return apiClient
      .post('/uploads', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
};
