/** Usuario autenticado de SGIT: identidad de Keycloak resuelta a perfil, permisos y unidades asignadas (ms-security). */
export interface AuthUser {
    // Id del usuario SGIT (no el de Keycloak)
    sub: string;
    username: string;
    fullName: string;
    profile: string;
    // Claves `<MÓDULO>:<acción>`, p. ej. INVENTORY:edit
    permissions: string[];
    // Unidades asignadas explícitamente (ADM-03: sin acceso implícito a toda la provincia)
    unitIds: string[];
}
