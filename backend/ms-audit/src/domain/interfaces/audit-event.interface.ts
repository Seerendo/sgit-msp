/** Evento de auditoría por registrar (AUD-01): actor, unidad, objeto, acción y valores anterior y nuevo, sin secretos. */
export interface NewAuditEvent {
    occurredAt: string; // ISO 8601
    actorId: string | null;
    actorUsername: string | null;
    action: string;
    entity: string;
    entityId: string | null;
    unitId: string | null;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    source: string;
}

/** Evento de auditoría registrado. */
export interface AuditEvent extends NewAuditEvent {
    id: string;
    recordedAt: string; // ISO 8601
}
