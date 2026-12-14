/** Patrones de mensajes TCP por microservicio (contrato gateway <-> ms). */

export enum SecurityPattern {
    // Identidad (Keycloak → usuario SGIT)
    SEC_RESOLVE_IDENTITY = 'SEC_RESOLVE_IDENTITY',
    SEC_SESSION_START = 'SEC_SESSION_START',
    SEC_GET_PROFILE_ME = 'SEC_GET_PROFILE_ME',
    // Usuarios (ADM-01)
    SEC_USERS_PAGINATED = 'SEC_USERS_PAGINATED',
    SEC_USER_FIND = 'SEC_USER_FIND',
    SEC_USER_CREATE = 'SEC_USER_CREATE',
    SEC_USER_UPDATE = 'SEC_USER_UPDATE',
    // Perfiles y permisos (ADM-02)
    SEC_PROFILES_LIST = 'SEC_PROFILES_LIST',
    SEC_PERMISSIONS_CATALOG = 'SEC_PERMISSIONS_CATALOG',
    SEC_PROFILE_SET_PERMISSIONS = 'SEC_PROFILE_SET_PERMISSIONS',
    // Asignación de dependencias (ADM-03)
    SEC_USER_UNITS_GET = 'SEC_USER_UNITS_GET',
    SEC_USER_UNITS_SET = 'SEC_USER_UNITS_SET',
}

export enum AuditPattern {
    AUD_RECORD = 'AUD_RECORD',
}
