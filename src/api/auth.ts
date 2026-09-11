import { apiClient } from './client';
import type { LoginResponse, MeResponse } from '@/types/api';

/** Auth domain — login / logout / current-user rehydration. */
export const authApi = {
  login(username: string, password: string): Promise<LoginResponse> {
    return apiClient
      .post(
        '/login',
        { username: username.trim(), password },
        { headers: { Accept: 'application/json', 'Content-Type': 'application/json' } },
      )
      .then((r) => r.data);
  },

  logout(): Promise<void> {
    return apiClient.post('/logout').then(() => undefined);
  },

  me(): Promise<MeResponse> {
    return apiClient.get('/me').then((r) => r.data);
  },
};
