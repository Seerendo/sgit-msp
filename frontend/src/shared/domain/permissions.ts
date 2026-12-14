/** Permisos efectivos emitidos por ms-security con formato `MODULO:accion`. */
export type Permission =
  | 'DASHBOARD:view'
  | 'ORG_UNITS:view'
  | 'ORG_UNITS:create'
  | 'ORG_UNITS:edit'
  | 'INVENTORY:view'
  | 'INVENTORY:create'
  | 'INVENTORY:edit'
  | 'INVENTORY:submit'
  | 'INVENTORY:sensitive'
  | 'REVIEW:view'
  | 'REVIEW:approve'
  | 'BULK_IMPORT:view'
  | 'BULK_IMPORT:create'
  | 'TRANSFER:view'
  | 'TRANSFER:create'
  | 'TRANSFER:approve'
  | 'REPORT:view'
  | 'REPORT:export'
  | 'REPORT:sensitive'
  | 'AUDIT:view'
  | 'ADMIN:view'
  | 'ADMIN:create'
  | 'ADMIN:edit';

export type ProfileCode = 'ADMIN' | 'SUPERVISOR' | 'REGISTRADOR' | 'CONSULTA';
