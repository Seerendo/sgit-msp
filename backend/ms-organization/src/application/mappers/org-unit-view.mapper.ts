import type { OrgUnit } from '../../domain/interfaces/org-unit.interface';
import type { OrgUnitView, UnitAncestorView } from '../interfaces/org-unit-view.interface';

// unitScope null = sin restricción: toda unidad cuenta como asignada
export function toOrgUnitView(unit: OrgUnit, unitScope: string[] | null): OrgUnitView {
    return {
        id: unit.id,
        type: unit.type,
        officialCode: unit.officialCode,
        name: unit.name,
        typologyId: unit.typologyId,
        parentId: unit.parentId,
        parentName: unit.parentName,
        active: unit.active,
        isDemo: unit.isDemo,
        assigned: unitScope === null || unitScope.includes(unit.id),
    };
}

export function toUnitAncestorView(unit: OrgUnit): UnitAncestorView {
    return { id: unit.id, type: unit.type, officialCode: unit.officialCode, name: unit.name };
}
