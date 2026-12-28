import type { Profile } from './profile.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const PROFILE_REPOSITORY = Symbol('PROFILE_REPOSITORY');

/** Puerto de perfiles y sus permisos (ADM-02). */
export interface ProfileRepository {
    findAll(): Promise<Profile[]>;
    findById(id: string): Promise<Profile | null>;
    findByCode(code: string): Promise<Profile | null>;
    create(code: string, name: string, permissions: string[]): Promise<Profile>;
    // Reemplaza el conjunto completo de permisos concedidos
    replacePermissions(profileId: string, permissions: string[]): Promise<void>;
}
