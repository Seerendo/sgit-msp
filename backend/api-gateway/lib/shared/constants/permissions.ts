/** Módulos del menú aprobado (PDF §02). */
export enum AppModule {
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

export enum PermissionAction {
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

export const perm = (module: AppModule, action: PermissionAction): PermissionKey => `${module}:${action}`;

const { VIEW, CREATE, EDIT, SUBMIT, APPROVE, EXPORT } = PermissionAction;
export { VIEW, CREATE, EDIT, SUBMIT, APPROVE, EXPORT };
