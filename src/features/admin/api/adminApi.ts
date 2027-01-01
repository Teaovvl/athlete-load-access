import { httpClient, toQueryString } from '@/core/api/httpClient';
import type { AuditEvent, User, UserRole } from '@/core/domain/types';

export interface UsersQuery {
  role: UserRole | '';
  q: string;
}

export const adminApi = {
  getUsers: (query: UsersQuery, signal?: AbortSignal) =>
    httpClient.get<User[]>(`/admin/users${toQueryString({ role: query.role, q: query.q.trim() })}`, signal),
  updateRole: (userId: string, role: UserRole) => httpClient.patch<User>(`/admin/users/${userId}`, { role }),
  getAudit: (signal?: AbortSignal) => httpClient.get<AuditEvent[]>('/admin/audit', signal),
};
