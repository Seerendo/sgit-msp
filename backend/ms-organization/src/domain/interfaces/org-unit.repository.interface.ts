import type { UnitType } from '../constants/unit-types';
import type { NewOrgUnit, OrgUnit, OrgUnitChanges, Pagination, UnitFilter } from './org-unit.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const ORG_UNIT_REPOSITORY = Symbol('ORG_UNIT_REPOSITORY');

/** Puerto de unidades organizacionales. La implementación vive en infraestructura. */
export interface OrgUnitRepository {
    // Unidades activas que cumplen el filtro, con el nombre del padre
    findPage(filter: UnitFilter, pagination: Pagination): Promise<[OrgUnit[], number]>;
    findById(id: string): Promise<OrgUnit | null>;
    findByIds(ids: string[]): Promise<OrgUnit[]>;
    findActiveChildren(parentId: string | null): Promise<OrgUnit[]>;
    // La unidad y todas sus descendientes, activas o no (conservan historial)
    findDescendantIds(unitId: string): Promise<string[]>;
    findByTypeAndCode(type: UnitType, officialCode: string): Promise<OrgUnit | null>;
    // Crea la unidad y fija su ruta materializada bajo la del padre
    create(unit: NewOrgUnit, parentPath: string | null): Promise<OrgUnit>;
    update(id: string, changes: OrgUnitChanges): Promise<OrgUnit>;
}
