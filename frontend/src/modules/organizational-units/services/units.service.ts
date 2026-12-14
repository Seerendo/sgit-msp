import { api } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';

import type { ContextConfigRow, OrgUnit, OrgUnitDetail, UnitFilters, UnitInput } from '../types/unit.types';

export const unitsService = {
  search: (filters: UnitFilters) => api<Paginated<OrgUnit>>('/units', { query: { ...filters } }),
  get: (id: string) => api<OrgUnitDetail>(`/units/${id}`),
  create: (input: UnitInput) => api<OrgUnit>('/units', { method: 'POST', body: input }),
  update: (id: string, input: Partial<UnitInput>) => api<OrgUnit>(`/units/${id}`, { method: 'PATCH', body: input }),
  contextsConfig: () => api<ContextConfigRow[]>('/admin/contexts-config'),
  setContextConfig: (unitType: string, context: string, enabled: boolean) => api('/admin/contexts-config', { method: 'PUT', body: { unitType, context, enabled } }),
};
