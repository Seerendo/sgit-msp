/** Módulos del menú aprobado (PDF §02). */
enum AppModule {
    DASHBOARD = 'DASHBOARD',
    ORG_UNITS = 'ORG_UNITS',
    INVENTORY = 'INVENTORY',
    REVIEW = 'REVIEW',
    BULK_IMPORT = 'BULK_IMPORT',
    TRANSFER = 'TRANSFER',
    REPORT = 'REPORT',
    AUDIT = 'AUDIT',
    ADMIN = 'ADMIN',
}

enum PermissionAction {
    VIEW = 'view',
    CREATE = 'create',
    EDIT = 'edit',
    SUBMIT = 'submit',
    APPROVE = 'approve',
    EXPORT = 'export',
    /** Lectura/escritura de campos sensibles: IP, firewall, contactos (RN-15). */
    SENSITIVE = 'sensitive',
}

export type PermissionKey = `${AppModule}:${PermissionAction}`;
