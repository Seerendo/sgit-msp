import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditEvent, AuthUser, pageParams, scopedUnitIds, toPaginated } from 'lib/shared';
import { RpcBadRequestException } from 'lib/shared/errors';

import { IAuditSearch } from '../../domain/interfaces/audit.interface';
import { sanitize } from '../../domain/models/sanitize';
import { AuditEventORM } from '../../infrastructure/dbal/entities/audit-event.orm';
import { AuditErrors } from '../../infrastructure/errors/error-message.enum';

@Injectable()
export class AuditService {
    constructor(@InjectRepository(AuditEventORM) private readonly events: Repository<AuditEventORM>) {}

    async record(event: AuditEvent) {
        await this.events.insert({
            occurredAt: event.occurredAt ? new Date(event.occurredAt) : new Date(),
            actorId: event.actorId ?? null,
            actorUsername: event.actorUsername ?? null,
            action: event.action,
            entity: event.entity,
            entityId: event.entityId ?? null,
            unitId: event.unitId ?? null,
            before: sanitize(event.before),
            after: sanitize(event.after),
            source: event.source,
        });
    }

    async search(params: IAuditSearch, user: AuthUser) {
        const { page, size, skip, take } = pageParams(params.page, params.size);
        if (params.from && params.to && new Date(params.from) > new Date(params.to)) throw new RpcBadRequestException(AuditErrors.INVALID_RANGE);

        const qb = this.events.createQueryBuilder('e');
        if (params.actor) qb.andWhere('e.actor_username ILIKE :actor', { actor: `%${params.actor}%` });
        if (params.action) qb.andWhere('e.action = :action', { action: params.action });
        if (params.entity) qb.andWhere('e.entity = :entity', { entity: params.entity });
        if (params.entityId) qb.andWhere('e.entity_id = :entityId', { entityId: params.entityId });
        if (params.unitId) qb.andWhere('e.unit_id = :unitId', { unitId: params.unitId });
        if (params.from) qb.andWhere('e.occurred_at >= :from', { from: params.from });
        if (params.to) qb.andWhere('e.occurred_at <= :to', { to: params.to });

        // Usuarios no administradores solo ven eventos de sus unidades asignadas
        const scope = scopedUnitIds(user);
        if (scope !== null) {
            if (!scope.length) return toPaginated([], 0, page, size);
            qb.andWhere('e.unit_id IN (:...scope)', { scope });
        }

        const [rows, total] = await qb.orderBy('e.occurredAt', 'DESC').skip(skip).take(take).getManyAndCount();
        return toPaginated(rows, total, page, size);
    }

    async actions() {
        const rows = await this.events.createQueryBuilder('e').select('DISTINCT e.action', 'action').orderBy('action').getRawMany();
        return rows.map((r) => r.action);
    }
}
