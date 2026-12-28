import { ProfileCode } from './profiles';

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

const perm = (module: AppModule, action: PermissionAction): PermissionKey => `${module}:${action}`;

/** Catálogo de permisos disponibles (módulo -> acciones aplicables). */
export const PERMISSION_CATALOG: Record<AppModule, PermissionAction[]> = {
    [AppModule.DASHBOARD]: [PermissionAction.VIEW],
    [AppModule.ORG_UNITS]: [PermissionAction.VIEW, PermissionAction.CREATE, PermissionAction.EDIT],
    [AppModule.INVENTORY]: [
        PermissionAction.VIEW,
        PermissionAction.CREATE,
        PermissionAction.EDIT,
        PermissionAction.SUBMIT,
        PermissionAction.SENSITIVE,
    ],
    [AppModule.REVIEW]: [PermissionAction.VIEW, PermissionAction.APPROVE],
    [AppModule.BULK_IMPORT]: [PermissionAction.VIEW, PermissionAction.CREATE],
    [AppModule.TRANSFER]: [PermissionAction.VIEW, PermissionAction.CREATE, PermissionAction.APPROVE],
    [AppModule.REPORT]: [PermissionAction.VIEW, PermissionAction.EXPORT, PermissionAction.SENSITIVE],
    [AppModule.AUDIT]: [PermissionAction.VIEW],
    [AppModule.ADMIN]: [PermissionAction.VIEW, PermissionAction.CREATE, PermissionAction.EDIT],
};

const { VIEW, CREATE, EDIT, SUBMIT, APPROVE, EXPORT } = PermissionAction;
const M = AppModule;

/**
 * Matriz propuesta por defecto (PDF §02). "Permiso" del documento se concede por defecto al perfil
 * que normalmente lo usa; el administrador puede ajustarla (denegar por defecto para lo no listado).
 */
export const DEFAULT_PROFILE_PERMISSIONS: Record<ProfileCode, PermissionKey[]> = {
    [ProfileCode.ADMIN]: (Object.entries(PERMISSION_CATALOG) as [AppModule, PermissionAction[]][]).flatMap(([m, actions]) =>
        actions.filter((a) => !(m === M.REVIEW && a === APPROVE)).map((a) => perm(m, a)),
    ),
    [ProfileCode.SUPERVISOR]: [
        perm(M.DASHBOARD, VIEW),
        perm(M.ORG_UNITS, VIEW),
        perm(M.INVENTORY, VIEW),
        perm(M.REVIEW, VIEW),
        perm(M.REVIEW, APPROVE),
        perm(M.TRANSFER, VIEW),
        perm(M.REPORT, VIEW),
        perm(M.REPORT, EXPORT),
        perm(M.AUDIT, VIEW),
    ],
    [ProfileCode.REGISTRADOR]: [
        perm(M.DASHBOARD, VIEW),
        perm(M.ORG_UNITS, VIEW),
        perm(M.INVENTORY, VIEW),
        perm(M.INVENTORY, CREATE),
        perm(M.INVENTORY, EDIT),
        perm(M.INVENTORY, SUBMIT),
        perm(M.BULK_IMPORT, VIEW),
        perm(M.BULK_IMPORT, CREATE),
        perm(M.TRANSFER, VIEW),
        perm(M.TRANSFER, CREATE),
        perm(M.TRANSFER, APPROVE),
        perm(M.REPORT, VIEW),
        perm(M.REPORT, EXPORT),
    ],
    [ProfileCode.CONSULTA]: [perm(M.DASHBOARD, VIEW), perm(M.ORG_UNITS, VIEW), perm(M.INVENTORY, VIEW), perm(M.REPORT, VIEW), perm(M.REPORT, EXPORT)],
};
