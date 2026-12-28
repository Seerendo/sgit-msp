import type { AuditEvent, NewAuditEvent } from './audit-event.interface';
import type { AuditFilter, Pagination } from './audit-filter.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const AUDIT_EVENT_REPOSITORY = Symbol('AUDIT_EVENT_REPOSITORY');

/** Puerto del registro de auditoría (solo se agrega, nunca se modifica). La implementación vive en infraestructura. */
export interface AuditEventRepository {
    save(event: NewAuditEvent): Promise<void>;
    findPage(filter: AuditFilter, pagination: Pagination): Promise<[AuditEvent[], number]>;
    findActions(): Promise<string[]>;
}
