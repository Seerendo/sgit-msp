import { ADMIN_PROFILE } from '../constants/access';

// Unidades visibles para el usuario; null = sin restricción (administrador). Sin usuario, ninguna
export function scopedUnitIds(profile: string | undefined, unitIds: string[] | undefined): string[] | null {
    if (profile === undefined) return [];
    if (profile === ADMIN_PROFILE) return null;
    return unitIds ?? [];
}

// Toda operación se restringe a las unidades asignadas: denegar por defecto
export function canAccessUnit(profile: string | undefined, unitIds: string[] | undefined, unitId: string): boolean {
    const scope = scopedUnitIds(profile, unitIds);
    return scope === null || scope.includes(unitId);
}

// Intersección de filtros de unidades; null = sin restricción
export function intersectUnits(current: string[] | null, allowed: string[] | null): string[] | null {
    if (allowed === null) return current;
    if (current === null) return allowed;
    return current.filter((unitId) => allowed.includes(unitId));
}
