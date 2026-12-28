import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import type { SelectQueryBuilder } from 'typeorm';
import type { InventoryContext } from '../../../domain/constants/inventory-contexts';
import { APPROVED_STATUSES, InventoryVersionStatus } from '../../../domain/constants/inventory-status';
import type {
    ContextState,
    Equipment,
    EquipmentRecord,
    EvaluationAnswerRecord,
    InternetLink,
    Inventory,
    InventoryVersion,
    LanAggregate,
    Pagination,
    ReviewObservation,
    VersionContent,
} from '../../../domain/interfaces/inventory.interface';
import type {
    ContextCount,
    InventoryRepository,
    InventoryTransaction,
    RecordFilter,
    StatusSummary,
} from '../../../domain/interfaces/inventory.repository.interface';
import { databaseError, escapeLike } from '../db-errors';
import { ORMContextState } from '../entities/context-state.entity';
import { ORMEquipment } from '../entities/equipment.entity';
import { ORMEquipmentRecord } from '../entities/equipment-record.entity';
import { ORMEvaluationAnswer } from '../entities/evaluation-answer.entity';
import { ORMInternetLink } from '../entities/internet-link.entity';
import { ORMInventory } from '../entities/inventory.entity';
import { ORMInventoryVersion } from '../entities/inventory-version.entity';
import { ORMLanAggregate } from '../entities/lan-aggregate.entity';
import { ORMReviewObservation } from '../entities/review-observation.entity';
import {
    toContextState,
    toEquipment,
    toEvaluationAnswer,
    toInternetLink,
    toInventoryVersion,
    toLanAggregate,
    toReviewObservation,
} from '../mappers/inventory.mapper';
import { findOrCreateInventory, recordWithEquipment, TypeOrmInventoryTransaction } from './inventory.transaction';

const LOCATION = 'InventoryRepositoryImpl';

/** Adaptador TypeORM del puerto InventoryRepository. */
@Injectable()
export class InventoryRepositoryImpl implements InventoryRepository {
    constructor(private readonly dataSource: DataSource) {}

    async findOrCreateInventory(unitId: string): Promise<Inventory> {
        return this.run('findOrCreateInventory', () => findOrCreateInventory(this.dataSource.manager, unitId));
    }

    async findVersion(id: string): Promise<InventoryVersion | null> {
        return this.run('findVersion', async () => {
            const entity = await this.dataSource.getRepository(ORMInventoryVersion).findOneBy({ id });
            return entity ? toInventoryVersion(entity) : null;
        });
    }

    async findVersions(unitId: string): Promise<InventoryVersion[]> {
        return this.run('findVersions', async () =>
            (await this.dataSource.getRepository(ORMInventoryVersion).find({ where: { unitId }, order: { number: 'DESC', id: 'ASC' } })).map(
                toInventoryVersion,
            ),
        );
    }

    async findAnswers(versionId: string, context?: InventoryContext): Promise<EvaluationAnswerRecord[]> {
        return this.run('findAnswers', async () =>
            (
                await this.dataSource
                    .getRepository(ORMEvaluationAnswer)
                    .find({ where: { versionId, context }, order: { questionCode: 'ASC', id: 'ASC' } })
            ).map(toEvaluationAnswer),
        );
    }

    async findContextState(versionId: string, context: InventoryContext): Promise<ContextState | null> {
        return this.run('findContextState', async () => {
            const entity = await this.dataSource.getRepository(ORMContextState).findOneBy({ versionId, context });
            return entity ? toContextState(entity) : null;
        });
    }

    async findRecords(versionId: string, context?: InventoryContext): Promise<EquipmentRecord[]> {
        return this.run('findRecords', async () => {
            const entities = await this.dataSource.getRepository(ORMEquipmentRecord).find({
                where: { versionId, context },
                relations: { equipment: true },
                order: { equipment: { code: 'ASC' }, id: 'ASC' },
            });
            return entities.map(recordWithEquipment);
        });
    }

    async findLanAggregates(versionId: string): Promise<LanAggregate[]> {
        return this.run('findLanAggregates', async () =>
            (await this.dataSource.getRepository(ORMLanAggregate).find({ where: { versionId }, order: { id: 'ASC' } })).map(toLanAggregate),
        );
    }

    async findInternetLinks(versionId: string): Promise<InternetLink[]> {
        return this.run('findInternetLinks', async () =>
            (await this.dataSource.getRepository(ORMInternetLink).find({ where: { versionId }, order: { linkIdentifier: 'ASC', id: 'ASC' } })).map(
                toInternetLink,
            ),
        );
    }

    async findObservations(versionId: string): Promise<ReviewObservation[]> {
        return this.run('findObservations', async () =>
            (await this.dataSource.getRepository(ORMReviewObservation).find({ where: { versionId }, order: { createdAt: 'DESC', id: 'ASC' } })).map(
                toReviewObservation,
            ),
        );
    }

    async findVersionContent(versionId: string): Promise<VersionContent> {
        const [answers, states, records, lans, links] = await Promise.all([
            this.findAnswers(versionId),
            this.run('findContextStates', async () =>
                (await this.dataSource.getRepository(ORMContextState).findBy({ versionId })).map(toContextState),
            ),
            this.findRecords(versionId),
            this.findLanAggregates(versionId),
            this.findInternetLinks(versionId),
        ]);
        return { answers, states, records, lans, links };
    }

    async findPendingReviews(unitIds: string[] | null, pagination: Pagination): Promise<[InventoryVersion[], number]> {
        return this.run('findPendingReviews', async () => {
            const [entities, total] = await this.dataSource.getRepository(ORMInventoryVersion).findAndCount({
                where: { status: InventoryVersionStatus.PENDIENTE_REVISION, ...(unitIds ? { unitId: In(unitIds) } : {}) },
                order: { submittedAt: 'ASC', id: 'ASC' },
                skip: (pagination.page - 1) * pagination.size,
                take: pagination.size,
            });
            return [entities.map(toInventoryVersion), total];
        });
    }

    async summarizeWorkingVersions(unitIds: string[] | null): Promise<StatusSummary[]> {
        return this.run('summarizeWorkingVersions', async () => {
            const query = this.dataSource
                .getRepository(ORMInventoryVersion)
                .createQueryBuilder('version')
                .innerJoin(
                    ORMInventory,
                    'inventory',
                    'inventory.draft_version_id = version.id OR (inventory.draft_version_id IS NULL AND inventory.current_version_id = version.id)',
                )
                .select('version.status', 'status')
                .addSelect('COUNT(*)', 'count')
                .addSelect('AVG(version.progress)', 'average')
                .groupBy('version.status');
            if (unitIds) query.where('version.unit_id IN (:...unitIds)', { unitIds });
            const rows = await query.getRawMany<{ status: InventoryVersionStatus; count: string; average: string | null }>();
            return rows.map((row) => ({ status: row.status, count: Number(row.count), averageProgress: Number(row.average ?? 0) }));
        });
    }

    async countEquipmentByContext(unitIds: string[] | null): Promise<ContextCount[]> {
        return this.run('countEquipmentByContext', async () => {
            const query = this.dataSource
                .getRepository(ORMEquipment)
                .createQueryBuilder('equipment')
                .select('equipment.context', 'context')
                .addSelect('COUNT(*)', 'count')
                .groupBy('equipment.context');
            if (unitIds) query.where('equipment.unit_id IN (:...unitIds)', { unitIds });
            const rows = await query.getRawMany<{ context: InventoryContext; count: string }>();
            return rows.map((row) => ({ context: row.context, count: Number(row.count) }));
        });
    }

    async findEquipment(id: string): Promise<Equipment | null> {
        return this.run('findEquipment', async () => {
            const entity = await this.dataSource.getRepository(ORMEquipment).findOneBy({ id });
            return entity ? toEquipment(entity) : null;
        });
    }

    async findEquipmentByCodes(unitId: string, codes: string[]): Promise<Equipment[]> {
        if (!codes.length) return [];
        return this.run('findEquipmentByCodes', async () =>
            (await this.dataSource.getRepository(ORMEquipment).findBy({ unitId, code: In(codes) })).map(toEquipment),
        );
    }

    async existsEquipmentCode(unitId: string, code: string): Promise<boolean> {
        return this.run('existsEquipmentCode', () => this.dataSource.getRepository(ORMEquipment).existsBy({ unitId, code }));
    }

    async searchEquipment(unitId: string, code: string, limit: number): Promise<Equipment[]> {
        return this.run('searchEquipment', async () => {
            const entities = await this.dataSource
                .getRepository(ORMEquipment)
                .createQueryBuilder('equipment')
                .where('equipment.unitId = :unitId', { unitId })
                .andWhere(`equipment.code ILIKE :code ESCAPE '\\'`, { code: `%${escapeLike(code)}%` })
                .orderBy('equipment.code', 'ASC')
                .addOrderBy('equipment.id', 'ASC')
                .take(limit)
                .getMany();
            return entities.map(toEquipment);
        });
    }

    async findRecordPage(filter: RecordFilter, pagination: Pagination): Promise<[EquipmentRecord[], number]> {
        return this.run('findRecordPage', async () => {
            const [entities, total] = await this.recordQuery(filter)
                .skip((pagination.page - 1) * pagination.size)
                .take(pagination.size)
                .getManyAndCount();
            return [entities.map(recordWithEquipment), total];
        });
    }

    async findRecordList(filter: RecordFilter, limit: number): Promise<EquipmentRecord[]> {
        return this.run('findRecordList', async () => (await this.recordQuery(filter).take(limit).getMany()).map(recordWithEquipment));
    }

    async transaction<T>(work: (transaction: InventoryTransaction) => Promise<T>): Promise<T> {
        try {
            return await this.dataSource.transaction((manager) => work(new TypeOrmInventoryTransaction(manager)));
        } catch (error) {
            throw databaseError(error, LOCATION, 'transaction');
        }
    }

    // Registros de la versión elegida de cada unidad, ordenados por unidad, contexto y código
    private recordQuery(filter: RecordFilter): SelectQueryBuilder<ORMEquipmentRecord> {
        const query = this.dataSource
            .getRepository(ORMEquipmentRecord)
            .createQueryBuilder('record')
            .innerJoinAndSelect('record.equipment', 'equipment');
        if (filter.source.kind === 'history') {
            // Versión aprobada vigente al cierre de la fecha de corte: la última aprobada hasta ese momento (RN-04)
            const parameters = { approved: APPROVED_STATUSES, cutoff: filter.source.cutoff };
            query
                .innerJoin(ORMInventoryVersion, 'version', 'version.id = record.version_id')
                .andWhere('version.status IN (:...approved) AND version.reviewed_at <= :cutoff', parameters)
                .andWhere(
                    `NOT EXISTS (SELECT 1 FROM inventory.inventory_version newer WHERE newer.unit_id = version.unit_id AND newer.status IN (:...approved)
                     AND newer.reviewed_at <= :cutoff AND newer.reviewed_at > version.reviewed_at)`,
                    parameters,
                );
            if (filter.unitIds) query.andWhere('version.unit_id IN (:...unitIds)', { unitIds: filter.unitIds });
        } else {
            const versionColumn = filter.source.kind === 'draft' ? 'inventory.draft_version_id' : 'inventory.current_version_id';
            query.innerJoin(ORMInventory, 'inventory', `${versionColumn} = record.version_id`);
            if (filter.unitIds) query.andWhere('inventory.unit_id IN (:...unitIds)', { unitIds: filter.unitIds });
        }
        if (filter.context) query.andWhere('record.context = :context', { context: filter.context });
        if (filter.statusId) query.andWhere(`record.attributes->>'statusId' = :statusId`, { statusId: filter.statusId });
        if (filter.search) query.andWhere(`equipment.code ILIKE :search ESCAPE '\\'`, { search: `%${escapeLike(filter.search)}%` });
        return query.orderBy('equipment.unitId').addOrderBy('record.context').addOrderBy('equipment.code').addOrderBy('record.id');
    }

    private async run<T>(fn: string, work: () => Promise<T>): Promise<T> {
        try {
            return await work();
        } catch (error) {
            throw databaseError(error, LOCATION, fn);
        }
    }
}
