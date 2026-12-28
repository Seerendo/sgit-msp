import type { UnitType } from '../../domain/constants/unit-types';

export interface OrgUnitView {
    id: string;
    type: UnitType;
    officialCode: string;
    name: string;
    typologyId: string | null;
    parentId: string | null;
    parentName?: string;
    active: boolean;
    isDemo: boolean;
    // ¿Está la unidad asignada al usuario? Siempre true para el administrador
    assigned: boolean;
}

export interface UnitAncestorView {
    id: string;
    type: UnitType;
    officialCode: string;
    name: string;
}

export interface OrgUnitDetailView extends OrgUnitView {
    ancestors: UnitAncestorView[];
}
