/** Evento de auditoría (AUD-01): actor, fecha, unidad, objeto, acción y valores anterior/nuevo; sin secretos. */
export interface AuditEvent {
    actorId?: string;
    actorUsername?: string;
    action: string;
    entity: string;
    entityId?: string;
    unitId?: string;
    before?: Record<string, any>;
    after?: Record<string, any>;
    source: string;
    occurredAt?: string;
}
