import { ALLOWED_PARENT, UnitType } from '../constants/unit-types';
import type { OrgUnit } from '../interfaces/org-unit.interface';

// ¿Necesita padre este tipo de unidad? El MSP es la raíz: no tiene
export const requiresParent = (type: UnitType): boolean => ALLOWED_PARENT[type].length > 0;

// El padre debe existir y ser de un tipo permitido por la jerarquía oficial; la raíz no admite padre
export function isAllowedParent(type: UnitType, parent: OrgUnit | null): boolean {
    if (!requiresParent(type)) return parent === null;
    return !!parent && ALLOWED_PARENT[type].includes(parent.type);
}

// Ids de los ancestros en orden (de la raíz al padre), a partir de la ruta materializada
export function ancestorIds(unit: Pick<OrgUnit, 'id' | 'path'>): string[] {
    return unit.path.split('/').filter((id) => id && id !== unit.id);
}

// Ruta materializada de una unidad nueva: la del padre más su propio id
export const childPath = (parentPath: string | null, id: string): string => `${parentPath ?? '/'}${id}/`;
