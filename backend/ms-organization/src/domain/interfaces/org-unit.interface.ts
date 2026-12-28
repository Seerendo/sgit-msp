import type { UnitType } from '../constants/unit-types';

/** Unidad organizacional (PDF §02: ID, tipo, código oficial, nombre, padre, activo). */
export interface OrgUnit {
    id: string;
    type: UnitType;
    // Código oficial (unicódigo para establecimientos; código de OT o Dirección), conservado como texto
    officialCode: string;
    name: string;
    // Tipología del establecimiento (catálogo institucional HEALTH_FACILITY_TYPOLOGY)
    typologyId: string | null;
    parentId: string | null;
    // Solo cuando la consulta trae el padre
    parentName?: string;
    // Ruta materializada de ids ancestros ("/id1/id2/") para filtrar la jerarquía
    path: string;
    active: boolean;
    // Datos de demostración (no institucionales)
    isDemo: boolean;
}

export type NewOrgUnit = Pick<OrgUnit, 'type' | 'officialCode' | 'name' | 'typologyId' | 'parentId' | 'active' | 'isDemo'>;

export type OrgUnitChanges = Partial<Pick<OrgUnit, 'officialCode' | 'name' | 'typologyId' | 'active'>>;

export interface UnitFilter {
    type?: UnitType;
    parentId?: string;
    // Descendientes de esta unidad (Dirección Provincial u Oficina Técnica)
    ancestorId?: string;
    search?: string;
    // Solo estas unidades; null o ausente = sin restricción
    unitScope?: string[] | null;
}

export interface Pagination {
    page: number;
    size: number;
}

// Forma de página que ya consume el frontend: se conserva totalCount y totalPages
export interface Page<T> {
    items: T[];
    page: number;
    size: number;
    totalCount: number;
    totalPages: number;
}
