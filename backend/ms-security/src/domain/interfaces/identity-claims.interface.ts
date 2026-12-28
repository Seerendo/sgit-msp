/** Claims del access token de Keycloak con los que el gateway resuelve la identidad SGIT. */
export interface IdentityClaims {
    sub: string;
    username: string;
    email?: string;
    fullName?: string;
}
