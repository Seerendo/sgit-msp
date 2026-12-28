import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import type { SelectQueryBuilder } from 'typeorm';
import type { AuditEvent, NewAuditEvent } from '../../../domain/interfaces/audit-event.interface';
import type { AuditFilter, Pagination } from '../../../domain/interfaces/audit-filter.interface';
import type { AuditEventRepository } from '../../../domain/interfaces/audit-event.repository.interface';
import { databaseError, escapeLike } from '../db-errors';
import { ORMAuditEvent } from '../entities/audit-event.entity';
import { toAuditEvent, toORMAuditEvent } from '../mappers/audit-event.mapper';

const LOCATION = 'AuditEventRepositoryImpl';

/** Adaptador TypeORM del puerto AuditEventRepository. */
@Injectable()
export class AuditEventRepositoryImpl implements AuditEventRepository {
    readonly #repository: Repository<ORMAuditEvent>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMAuditEvent);
    }

    async save(event: NewAuditEvent): Promise<void> {
        try {
            await this.#repository.save(this.#repository.create(toORMAuditEvent(event)));
        } catch (error) {
            throw databaseError(error, LOCATION, 'save');
        }
    }

    async findPage(filter: AuditFilter, pagination: Pagination): Promise<[AuditEvent[], number]> {
        try {
            const [entities, total] = await this.applyFilter(this.#repository.createQueryBuilder('event'), filter)
                .orderBy('event.occurredAt', 'DESC')
                .addOrderBy('event.id', 'ASC') // desempate estable para que la paginación no repita ni salte filas
                .skip((pagination.page - 1) * pagination.size)
                .take(pagination.size)
                .getManyAndCount();
            return [entities.map(toAuditEvent), total];
        } catch (error) {
            throw databaseError(error, LOCATION, 'findPage');
        }
    }

    async findActions(): Promise<string[]> {
        try {
            const rows = await this.#repository
                .createQueryBuilder('event')
                .select('DISTINCT event.action', 'action')
                .orderBy('action')
                .getRawMany<{ action: string }>();
            return rows.map((row) => row.action);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findActions');
        }
    }

    private applyFilter(query: SelectQueryBuilder<ORMAuditEvent>, filter: AuditFilter): SelectQueryBuilder<ORMAuditEvent> {
        if (filter.actor) query.andWhere(`event.actorUsername ILIKE :actor ESCAPE '\\'`, { actor: `%${escapeLike(filter.actor)}%` });
        if (filter.action) query.andWhere('event.action = :action', { action: filter.action });
        if (filter.entity) query.andWhere('event.entity = :entity', { entity: filter.entity });
        if (filter.entityId) query.andWhere('event.entityId = :entityId', { entityId: filter.entityId });
        if (filter.unitId) query.andWhere('event.unitId = :unitId', { unitId: filter.unitId });
        if (filter.from) query.andWhere('event.occurredAt >= :from', { from: filter.from });
        if (filter.to) query.andWhere('event.occurredAt <= :to', { to: filter.to });
        if (filter.unitScope) query.andWhere('event.unitId IN (:...unitScope)', { unitScope: filter.unitScope });
        return query;
    }
}
