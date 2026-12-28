import type { AuditEvent, NewAuditEvent } from '../../../domain/interfaces/audit-event.interface';
import type { ORMAuditEvent } from '../entities/audit-event.entity';

export function toAuditEvent(entity: ORMAuditEvent): AuditEvent {
    return {
        id: entity.id,
        occurredAt: entity.occurredAt.toISOString(),
        actorId: entity.actorId,
        actorUsername: entity.actorUsername,
        action: entity.action,
        entity: entity.entity,
        entityId: entity.entityId,
        unitId: entity.unitId,
        before: entity.before,
        after: entity.after,
        source: entity.source,
        recordedAt: entity.recordedAt.toISOString(),
    };
}

export function toORMAuditEvent(event: NewAuditEvent): Partial<ORMAuditEvent> {
    return { ...event, occurredAt: new Date(event.occurredAt) };
}
