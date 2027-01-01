import { httpClient } from '@/core/api/httpClient';
import type { User } from '@/core/domain/types';

export interface LoginResponse {
  token: string;
  user: User;
}

/** Data-access layer of the auth feature: the only place that knows the endpoints. */
export const authApi = {
  login: (email: string, password: string) =>
    httpClient.post<LoginResponse>('/auth/login', { email, password }),
  me: () => httpClient.get<User>('/auth/me'),
  updateProfile: (name: string) => httpClient.put<User>('/auth/me', { name }),
  /** Tells the server's audit log that a route guard refused a page. */
  reportRouteDenied: (path: string, reason: string) =>
    httpClient.post<null>('/audit/route-denials', { path, reason }),
};
