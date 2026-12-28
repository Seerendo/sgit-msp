import { PERMISSION_CATALOG } from '../constants/permissions';

const VALID_PERMISSIONS = new Set(Object.entries(PERMISSION_CATALOG).flatMap(([module, actions]) => actions.map((action) => `${module}:${action}`)));

// Permisos que no existen en el catálogo
export const unknownPermissions = (permissions: string[]): string[] => permissions.filter((permission) => !VALID_PERMISSIONS.has(permission));
