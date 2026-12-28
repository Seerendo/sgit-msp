// Token de inyección: las interfaces no existen en tiempo de ejecución
export const AUDIT_LOG = Symbol('AUDIT_LOG');

/** Cambio que se deja en el registro de auditoría (AUD-01): quién, qué objeto, qué acción y valores anterior y nuevo. */
export interface AuditEntry {
    action: string;
    entity: string;
    entityId?: string | null;
    unitId?: string | null;
    actorId?: string | null;
    actorUsername?: string | null;
    before?: unknown;
    after?: unknown;
}

/** Puerto: registro de auditoría. Hoy lo resuelve ms-audit por TCP; registrar nunca debe impedir la operación. */
export interface AuditLog {
    record(requestId: string, entry: AuditEntry): Promise<void>;
}
