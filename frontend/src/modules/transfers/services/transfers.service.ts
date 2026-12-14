import { api } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';

import type { Transfer } from '../types/transfer.types';

export const transfersService = {
  list: (params: { status?: string; direction?: 'in' | 'out'; page?: number }) => api<Paginated<Transfer>>('/transfers', { query: params }),
  request: (body: { equipmentId: string; destinationUnitId: string; transferDate: string; reasonId: string; notes?: string }) => api<Transfer>('/transfers', { method: 'POST', body }),
  receive: (id: string, notes?: string) => api<Transfer>(`/transfers/${id}/receive`, { method: 'POST', body: { notes } }),
  cancel: (id: string) => api<Transfer>(`/transfers/${id}/cancel`, { method: 'POST' }),
};
