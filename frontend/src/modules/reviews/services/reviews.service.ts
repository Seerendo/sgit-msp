import type { InventoryVersion } from '@/modules/inventories';
import type { OrgUnit } from '@/modules/organizational-units';
import { api } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';

export type PendingReview = InventoryVersion & { unit: OrgUnit | null };

export const reviewsService = {
  pending: (page = 1) => api<Paginated<PendingReview>>('/reviews/pending', { query: { page } }),
  approve: (versionId: string) => api<InventoryVersion>(`/reviews/${versionId}/approve`, { method: 'POST' }),
  return: (versionId: string, observations: { context?: string; observation: string }[]) =>
    api<InventoryVersion>(`/reviews/${versionId}/return`, { method: 'POST', body: { observations } }),
};
