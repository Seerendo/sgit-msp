import type { UnitType } from '@/shared/domain/labels';

export interface OrgUnit {
  id: string;
  type: UnitType;
  officialCode: string;
  name: string;
  typologyId: string | null;
  parentId: string | null;
  parentName?: string | null;
  active: boolean;
  isDemo: boolean;
  assigned?: boolean;
}

export interface OrgUnitDetail extends OrgUnit {
  ancestors: Pick<OrgUnit, 'id' | 'type' | 'officialCode' | 'name'>[];
}

export interface UnitFilters {
  type?: UnitType | '';
  parentId?: string;
  ancestorId?: string;
  search?: string;
  onlyAssigned?: boolean;
  page?: number;
  size?: number;
}

export interface UnitInput {
  type: UnitType;
  officialCode: string;
  name: string;
  parentId?: string;
  typologyId?: string;
  active?: boolean;
}

export interface ContextConfigRow {
  unitType: UnitType;
  contexts: { context: string; enabled: boolean }[];
}
