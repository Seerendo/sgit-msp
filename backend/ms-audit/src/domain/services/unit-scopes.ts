import { ADMIN_PROFILE } from '../constants/profiles';

// Unidades visibles para un usuario: null = sin restricción (administrador); el resto solo ve sus unidades asignadas
export function scopedUnitIds(profile: string | undefined, unitIds: string[] | undefined): string[] | null {
    if (!profile) return [];
    if (profile === ADMIN_PROFILE) return null;
    return unitIds ?? [];
}
