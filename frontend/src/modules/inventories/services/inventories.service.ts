import { api } from '@/shared/lib/http';

import type {
  Answer,
  Attributes,
  ContextDefinition,
  EvaluationData,
  InventorySummary,
  InventoryVersion,
  ItemsData,
  VersionDetail,
} from '../types/inventory.types';

type WithRowVersion = { rowVersion?: number };

export const inventoriesService = {
  contexts: () => api<ContextDefinition[]>('/inventories/contexts'),
  summary: (unitId: string) => api<InventorySummary>(`/inventories/${unitId}`),
  openDraft: (unitId: string) => api<InventoryVersion>(`/inventories/${unitId}/draft`, { method: 'POST' }),
  versions: (unitId: string) => api<InventoryVersion[]>(`/inventories/${unitId}/versions`),
  versionDetail: (versionId: string) => api<VersionDetail>(`/inventories/versions/${versionId}`),
  evaluation: (unitId: string, context: string, version = 'draft') =>
    api<EvaluationData>(`/inventories/${unitId}/contexts/${context}/evaluation`, { query: { version } }),
  saveEvaluation: (
    unitId: string,
    context: string,
    body: {
      rowVersion?: number;
      answers: { questionCode: string; answer: Answer; justification?: string }[];
      notApplicable?: boolean;
      notApplicableJustification?: string;
    },
  ) => api<WithRowVersion>(`/inventories/${unitId}/contexts/${context}/evaluation`, { method: 'PUT', body }),
  items: (unitId: string, context: string, version = 'draft') =>
    api<ItemsData>(`/inventories/${unitId}/contexts/${context}/items`, { query: { version } }),
  createEquipment: (unitId: string, body: { rowVersion?: number; context: string; attributes: Attributes }) =>
    api<WithRowVersion & { quantity: number }>(`/inventories/${unitId}/equipment`, { method: 'POST', body }),
  createGrouped: (
    unitId: string,
    body: { rowVersion?: number; context: string; common: Attributes; items: { code: string; serialNumber?: string }[] },
  ) => api<WithRowVersion & { quantity: number }>(`/inventories/${unitId}/equipment/grouped`, { method: 'POST', body }),
  updateEquipment: (unitId: string, recordId: string, body: { rowVersion?: number; attributes: Attributes }) =>
    api<WithRowVersion>(`/inventories/${unitId}/equipment/${recordId}`, { method: 'PATCH', body }),
  saveLan: (unitId: string, body: { rowVersion?: number; aggregates: Attributes[] }) =>
    api<WithRowVersion>(`/inventories/${unitId}/lan`, { method: 'PUT', body }),
  createLink: (unitId: string, body: { rowVersion?: number; attributes: Attributes }) =>
    api<WithRowVersion & { id: string }>(`/inventories/${unitId}/internet-links`, { method: 'POST', body }),
  updateLink: (unitId: string, linkId: string, body: { rowVersion?: number; attributes: Attributes }) =>
    api<WithRowVersion & { id: string }>(`/inventories/${unitId}/internet-links/${linkId}`, { method: 'PATCH', body }),
  submit: (unitId: string, rowVersion: number) => api<InventoryVersion>(`/inventories/${unitId}/submit`, { method: 'POST', body: { rowVersion } }),
  searchEquipment: (unitId: string, code: string) =>
    api<{ id: string; code: string; context: string }[]>(`/inventories/${unitId}/equipment/search`, { query: { code } }),
};
