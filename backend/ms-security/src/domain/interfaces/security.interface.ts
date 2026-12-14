/** Claims del access token de Keycloak que el gateway envía para resolver la identidad SGIT. */
export interface IIdentityClaims {
    sub: string;
    username: string;
    email?: string;
    fullName?: string;
}

export interface IUserData {
    username: string;
    fullName: string;
    email: string;
    profileId: string;
    active?: boolean;
    /** Contraseña temporal: Keycloak exige cambiarla en el primer ingreso. */
    password?: string;
}

export interface IUserUnitsData {
    userId: string;
    unitIds: string[];
}
