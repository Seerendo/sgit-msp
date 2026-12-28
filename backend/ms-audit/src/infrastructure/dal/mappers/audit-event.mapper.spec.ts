import type { ORMAuditEvent } from '../entities/audit-event.entity';
import { toAuditEvent, toORMAuditEvent } from './audit-event.mapper';

const entity: ORMAuditEvent = {
    id: 'e1',
    occurredAt: new Date('2026-01-02T03:04:05.000Z'),
    actorId: null,
    actorUsername: 'ana',
    action: 'UPDATE',
    entity: 'USER',
    entityId: 'u1',
    unitId: null,
    before: { a: 1 },
    after: { a: 2 },
    source: 'ms-security',
    recordedAt: new Date('2026-01-02T03:04:06.000Z'),
};

describe('audit-event.mapper', () => {
    it('convierte la entidad al modelo con fechas ISO', () => {
        expect(toAuditEvent(entity)).toEqual({ ...entity, occurredAt: '2026-01-02T03:04:05.000Z', recordedAt: '2026-01-02T03:04:06.000Z' });
    });

    it('convierte el evento nuevo a entidad con la fecha como Date', () => {
        const { id: _id, recordedAt: _recordedAt, ...event } = toAuditEvent(entity);
        expect(toORMAuditEvent(event).occurredAt).toEqual(entity.occurredAt);
    });
});
