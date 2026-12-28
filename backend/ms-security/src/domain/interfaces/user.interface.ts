interface UserProfile {
    id: string;
    code: string;
    name: string;
    // Vacío cuando la consulta no carga los permisos
    permissions: string[];
}

/**
 * Usuario de SGIT. La identidad y las credenciales viven en Keycloak (realm "sgit"); aquí se guardan el perfil, el
 * estado y las unidades asignadas (ADM-01/03).
 */
export interface User {
    id: string;
    username: string;
    email: string;
    fullName: string;
    // Id en Keycloak (claim "sub"): se vincula al crear el usuario o en su primer ingreso
    keycloakId: string | null;
    profileId: string;
    profile: UserProfile | null;
    active: boolean;
    lastLoginAt: string | null;
    createdAt: string;
    // Vacío cuando la consulta no carga las unidades
    unitIds: string[];
}

export type NewUser = Pick<User, 'username' | 'email' | 'fullName' | 'profileId' | 'active' | 'keycloakId'>;

export type UserChanges = Partial<Pick<User, 'username' | 'email' | 'fullName' | 'profileId' | 'active' | 'keycloakId'>>;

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
