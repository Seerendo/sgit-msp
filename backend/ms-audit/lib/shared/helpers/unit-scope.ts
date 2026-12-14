import { AuthUser } from '../interfaces/auth-user.interface';
import { ProfileCode } from '../constants/profiles.enum';

/** Unidades visibles para el usuario (null = sin restricción: administrador). */
export function scopedUnitIds(user: AuthUser | undefined): string[] | null {
    if (!user) return [];
    if (user.profile === ProfileCode.ADMIN) return null;
    return user.unitIds ?? [];
}
