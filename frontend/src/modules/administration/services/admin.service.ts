import { api } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';

import type { Profile, UserInput, UserRow } from '../types/admin.types';

export const adminService = {
  users: (params: { search?: string; page?: number }) => api<Paginated<UserRow>>('/admin/users', { query: params }),
  createUser: (body: UserInput) => api<UserRow>('/admin/users', { method: 'POST', body }),
  updateUser: (id: string, body: Partial<UserInput>) => api<UserRow>(`/admin/users/${id}`, { method: 'PATCH', body }),
  userUnits: (id: string) => api<string[]>(`/admin/users/${id}/units`),
  setUserUnits: (id: string, unitIds: string[]) => api(`/admin/users/${id}/units`, { method: 'PUT', body: { unitIds } }),
  profiles: () => api<Profile[]>('/admin/profiles'),
  permissionsCatalog: () => api<Record<string, string[]>>('/admin/permissions'),
  setProfilePermissions: (id: string, permissions: string[]) => api(`/admin/profiles/${id}/permissions`, { method: 'PUT', body: { permissions } }),
};
