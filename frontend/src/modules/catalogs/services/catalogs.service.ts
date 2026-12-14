import { api } from '@/shared/lib/http';

import type { Catalog, CatalogItem, CatalogRequest } from '../types/catalog.types';

export const catalogsService = {
  list: () => api<Catalog[]>('/catalogs'),
  items: (code: string, params: { parentItemId?: string; includeInactive?: boolean; search?: string } = {}) => api<CatalogItem[]>(`/catalogs/${code}/items`, { query: params }),
  createItem: (code: string, name: string, parentItemId?: string) => api<CatalogItem>(`/catalogs/${code}/items`, { method: 'POST', body: { name, parentItemId } }),
  updateItem: (id: string, body: { name?: string; active?: boolean }) => api<CatalogItem>(`/catalogs/items/${id}`, { method: 'PATCH', body }),
  requests: (status?: string) => api<CatalogRequest[]>('/catalogs/requests', { query: { status } }),
  createRequest: (body: { catalogCode: string; proposedValue: string; parentItemId?: string; reason?: string }) => api<CatalogRequest>('/catalogs/requests', { method: 'POST', body }),
  resolveRequest: (id: string, approve: boolean, resolution?: string) => api<CatalogRequest>(`/catalogs/requests/${id}`, { method: 'PATCH', body: { approve, resolution } }),
};
