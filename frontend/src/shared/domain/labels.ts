import type { BadgeTone } from '../components/ui/feedback';

export type UnitType = 'MSP' | 'PLANTA_CENTRAL' | 'DIRECCION_PROVINCIAL' | 'OFICINA_TECNICA' | 'ESTABLECIMIENTO_SALUD';
export type VersionStatus = 'EN_EDICION' | 'PENDIENTE_REVISION' | 'OBSERVADO' | 'APROBADO' | 'HISTORICO';
export type TransferStatus = 'SOLICITADO' | 'RECIBIDO' | 'CANCELADO';

export const UNIT_TYPE_LABEL: Record<UnitType, string> = {
  MSP: 'Ministerio',
  PLANTA_CENTRAL: 'Planta Central',
  DIRECCION_PROVINCIAL: 'Dirección Provincial',
  OFICINA_TECNICA: 'Oficina Técnica',
  ESTABLECIMIENTO_SALUD: 'Establecimiento de salud',
};

/** Jerarquía permitida (PDF ORG-01): tipo de unidad → tipos de padre válidos. */
export const ALLOWED_PARENT: Record<UnitType, UnitType[]> = {
  MSP: [],
  PLANTA_CENTRAL: ['MSP'],
  DIRECCION_PROVINCIAL: ['MSP'],
  OFICINA_TECNICA: ['DIRECCION_PROVINCIAL'],
  ESTABLECIMIENTO_SALUD: ['OFICINA_TECNICA'],
};

export const VERSION_STATUS: Record<VersionStatus, { label: string; tone: BadgeTone }> = {
  EN_EDICION: { label: 'En edición', tone: 'blue' },
  PENDIENTE_REVISION: { label: 'Pendiente de revisión', tone: 'amber' },
  OBSERVADO: { label: 'Observado', tone: 'red' },
  APROBADO: { label: 'Aprobado', tone: 'green' },
  HISTORICO: { label: 'Histórico', tone: 'slate' },
};

export const TRANSFER_STATUS: Record<TransferStatus, { label: string; tone: BadgeTone }> = {
  SOLICITADO: { label: 'Solicitado', tone: 'amber' },
  RECIBIDO: { label: 'Recibido', tone: 'green' },
  CANCELADO: { label: 'Cancelado', tone: 'slate' },
};

export const CONTEXT_LABEL: Record<string, string> = {
  INFRAESTRUCTURA_FISICA: 'Infraestructura física',
  ENERGIA_ELECTRICA: 'Energía eléctrica',
  SERVIDORES: 'Servidores',
  EQUIPOS_RED: 'Equipos de red',
  RED_LAN: 'Red interna LAN',
  FIREWALL: 'Firewall',
  EQUIPOS_USUARIO_FINAL: 'Equipos de usuario final',
  SERVICIOS_INTERNET: 'Servicios de Internet',
};

export const PERMISSION_MODULE_LABEL: Record<string, string> = {
  DASHBOARD: 'Inicio',
  ORG_UNITS: 'Unidades organizacionales',
  INVENTORY: 'Inventarios',
  REVIEW: 'Revisión y aprobación',
  BULK_IMPORT: 'Carga masiva',
  TRANSFER: 'Traslados',
  REPORT: 'Consultas y reportes',
  AUDIT: 'Historial y auditoría',
  ADMIN: 'Administración',
};

export const PERMISSION_ACTION_LABEL: Record<string, string> = {
  view: 'Ver',
  create: 'Crear',
  edit: 'Editar',
  submit: 'Enviar',
  approve: 'Aprobar',
  export: 'Exportar',
  sensitive: 'Datos sensibles',
};
