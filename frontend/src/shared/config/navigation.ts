import type { Permission } from '../domain/permissions';

export interface NavItem {
  href: string;
  label: string;
  /** Código de pantalla del documento funcional SGIT-MSP. */
  screen: string;
  permission: Permission;
  icon: string;
}

/** Menú principal (PDF §Menú): nueve opciones, visibles según permisos efectivos. */
export const NAVIGATION: NavItem[] = [
  { href: '/inicio', label: 'Inicio', screen: 'INI-01', permission: 'DASHBOARD:view', icon: '⌂' },
  { href: '/unidades', label: 'Unidades organizacionales', screen: 'ORG-01', permission: 'ORG_UNITS:view', icon: '▦' },
  { href: '/inventarios', label: 'Inventarios', screen: 'INV-00', permission: 'INVENTORY:view', icon: '▤' },
  { href: '/revision', label: 'Revisión y aprobación', screen: 'REV-01', permission: 'REVIEW:view', icon: '✓' },
  { href: '/carga-masiva', label: 'Carga masiva', screen: 'IMP-01', permission: 'BULK_IMPORT:view', icon: '⇪' },
  { href: '/traslados', label: 'Traslados', screen: 'TRA-01', permission: 'TRANSFER:view', icon: '⇄' },
  { href: '/consultas', label: 'Consultas y reportes', screen: 'CON-01', permission: 'REPORT:view', icon: '⌕' },
  { href: '/historial', label: 'Historial y auditoría', screen: 'HIS-01', permission: 'INVENTORY:view', icon: '◷' },
  { href: '/administracion', label: 'Administración', screen: 'ADM-01', permission: 'ADMIN:view', icon: '⚙' },
];
