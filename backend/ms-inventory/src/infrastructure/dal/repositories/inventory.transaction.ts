import type { EntityManager } from 'typeorm';
import { In } from 'typeorm';
import { InventoryVersionStatus, ImportBatchStatus, TransferStatus } from '../../../domain/constants/inventory-status';
import type {
    Attributes,
    Equipment,
    EquipmentChanges,
    EquipmentRecord,
    EvaluationAnswerRecord,
    InternetLink,
    Inventory,
    InventoryChanges,
    InventoryVersion,
    NewContextState,
    NewEquipment,
    NewEquipmentRecord,
    NewEvaluationAnswer,
    NewInventoryVersion,
    NewReviewObservation,
    VersionChanges,
} from '../../../domain/interfaces/inventory.interface';
import type { InventoryTransaction, LinkReferenceField } from '../../../domain/interfaces/inventory.repository.interface';
import type { Transfer, TransferReception } from '../../../domain/interfaces/transfer.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';
import { databaseError, isUniqueViolation } from '../db-errors';
import { ORMContextState } from '../entities/context-state.entity';
import { ORMEquipment } from '../entities/equipment.entity';
import { ORMEquipmentRecord } from '../entities/equipment-record.entity';
import { ORMEvaluationAnswer } from '../entities/evaluation-answer.entity';
import { ORMImportBatch } from '../entities/import-batch.entity';
import { ORMInternetLink } from '../entities/internet-link.entity';
import { ORMInventory } from '../entities/inventory.entity';
import { ORMInventoryVersion } from '../entities/inventory-version.entity';
import { ORMLanAggregate } from '../entities/lan-aggregate.entity';
import { ORMReviewObservation } from '../entities/review-observation.entity';
import { ORMTransfer } from '../entities/transfer.entity';
import {
    toEquipment,
    toEquipmentRecord,
    toEvaluationAnswer,
    toInternetLink,
    toInventory,
    toInventoryVersion,
    toTransfer,
} from '../mappers/inventory.mapper';

const LOCATION = 'TypeOrmInventoryTransaction';

// Crea el inventario de la unidad si no existe; con el índice único por unidad, dos solicitudes simultáneas no lo duplican
export async function findOrCreateInventory(manager: EntityManager, unitId: string): Promise<Inventory> {
    const existing = await manager.findOneBy(ORMInventory, { unitId });
    if (existing) return toInventory(existing);
    await manager.createQueryBuilder().insert().into(ORMInventory).values({ unitId, lastNumber: 0 }).orIgnore().execute();
    return toInventory(await manager.findOneByOrFail(ORMInventory, { unitId }));
}

// El registro se consulta siempre con su equipo
export const recordWithEquipment = (entity: ORMEquipmentRecord): EquipmentRecord => toEquipmentRecord(entity, entity.equipment as ORMEquipment);

/** Adaptador de InventoryTransaction sobre el EntityManager de una transacción de TypeORM. */
export class TypeOrmInventoryTransaction implements InventoryTransaction {
    constructor(private readonly manager: EntityManager) {}

    async findOrCreateInventory(unitId: string): Promise<Inventory> {
        return this.run('findOrCreateInventory', () => findOrCreateInventory(this.manager, unitId));
    }

    async lockInventory(inventoryId: string): Promise<Inventory> {
        return this.run('lockInventory', async () =>
            toInventory(
                await this.manager
                    .createQueryBuilder(ORMInventory, 'inventory')
                    .setLock('pessimistic_write')
                    .where('inventory.id = :inventoryId', { inventoryId })
                    .getOneOrFail(),
            ),
        );
    }

    async updateInventory(id: string, changes: InventoryChanges): Promise<void> {
        await this.run('updateInventory', () => this.manager.update(ORMInventory, id, changes));
    }

    async lockVersion(id: string): Promise<InventoryVersion | null> {
        return this.run('lockVersion', async () => {
            const entity = await this.manager
                .createQueryBuilder(ORMInventoryVersion, 'version')
                .setLock('pessimistic_write')
                .where('version.id = :id', { id })
                .getOne();
            return entity ? toInventoryVersion(entity) : null;
        });
    }

    async getVersion(id: string): Promise<InventoryVersion> {
        return this.run('getVersion', async () => toInventoryVersion(await this.manager.findOneByOrFail(ORMInventoryVersion, { id })));
    }

    async createVersion(version: NewInventoryVersion): Promise<InventoryVersion> {
        return this.run('createVersion', async () =>
            toInventoryVersion(
                await this.manager.save(
                    this.manager.create(ORMInventoryVersion, {
                        ...version,
                        status: InventoryVersionStatus.EN_EDICION,
                        enabledContexts: [],
                        progress: 0,
                    }),
                ),
            ),
        );
    }

    async updateVersion(id: string, changes: VersionChanges): Promise<void> {
        const now = new Date();
        const values: Partial<ORMInventoryVersion> = {};
        if (changes.status) values.status = changes.status;
        if (changes.enabledContexts) values.enabledContexts = changes.enabledContexts;
        if (changes.progress !== undefined) values.progress = changes.progress;
        if (changes.submitted)
            Object.assign(values, { submittedAt: now, submittedBy: changes.submitted.by, submittedByUsername: changes.submitted.username });
        if (changes.reviewed)
            Object.assign(values, { reviewedAt: now, reviewedBy: changes.reviewed.by, reviewedByUsername: changes.reviewed.username });
        // El UPDATE de TypeORM incrementa row_version y fija updated_at
        await this.run('updateVersion', () =>
            this.manager.createQueryBuilder().update(ORMInventoryVersion).set(values).where('id = :id', { id }).execute(),
        );
    }

    async copyVersionContent(fromVersionId: string, toVersionId: string): Promise<void> {
        await this.run('copyVersionContent', async () => {
            const versionId = fromVersionId;
            const [answers, states, records, lans, links] = await Promise.all([
                this.manager.findBy(ORMEvaluationAnswer, { versionId }),
                this.manager.findBy(ORMContextState, { versionId }),
                this.manager.findBy(ORMEquipmentRecord, { versionId }),
                this.manager.findBy(ORMLanAggregate, { versionId }),
                this.manager.findBy(ORMInternetLink, { versionId }),
            ]);
            const copy = { versionId: toVersionId };
            await this.manager.save(
                this.manager.create(
                    ORMEvaluationAnswer,
                    answers.map(({ context, questionCode, answer, justification }) => ({ context, questionCode, answer, justification, ...copy })),
                ),
            );
            await this.manager.save(
                this.manager.create(
                    ORMContextState,
                    states.map(({ context, notApplicable, justification }) => ({ context, notApplicable, justification, ...copy })),
                ),
            );
            await this.manager.save(
                this.manager.create(
                    ORMEquipmentRecord,
                    records.map(({ equipmentId, context, attributes, updatedBy }) => ({ equipmentId, context, attributes, updatedBy, ...copy })),
                ),
            );
            await this.manager.save(
                this.manager.create(
                    ORMLanAggregate,
                    lans.map(({ attributes }) => ({ attributes, ...copy })),
                ),
            );
            await this.manager.save(
                this.manager.create(
                    ORMInternetLink,
                    links.map(({ linkIdentifier, attributes }) => ({ linkIdentifier, attributes, ...copy })),
                ),
            );
        });
    }

    async findAnswer(versionId: string, questionCode: string): Promise<EvaluationAnswerRecord | null> {
        return this.run('findAnswer', async () => {
            const entity = await this.manager.findOneBy(ORMEvaluationAnswer, { versionId, questionCode });
            return entity ? toEvaluationAnswer(entity) : null;
        });
    }

    async upsertAnswer(answer: NewEvaluationAnswer): Promise<void> {
        await this.run('upsertAnswer', () => this.manager.upsert(ORMEvaluationAnswer, answer, ['versionId', 'questionCode']));
    }

    async upsertContextState(state: NewContextState): Promise<void> {
        await this.run('upsertContextState', () => this.manager.upsert(ORMContextState, state, ['versionId', 'context']));
    }

    async findEquipment(id: string): Promise<Equipment> {
        return this.run('findEquipment', async () => toEquipment(await this.manager.findOneByOrFail(ORMEquipment, { id })));
    }

    async findEquipmentByCodes(unitId: string, codes: string[]): Promise<Equipment[]> {
        if (!codes.length) return [];
        return this.run('findEquipmentByCodes', async () => (await this.manager.findBy(ORMEquipment, { unitId, code: In(codes) })).map(toEquipment));
    }

    async existsEquipmentCode(unitId: string, code: string): Promise<boolean> {
        return this.run('existsEquipmentCode', () => this.manager.existsBy(ORMEquipment, { unitId, code }));
    }

    async createEquipment(equipment: NewEquipment): Promise<Equipment> {
        try {
            return toEquipment(await this.manager.save(this.manager.create(ORMEquipment, equipment)));
        } catch (error) {
            // Índice único (unidad, código): otra solicitud registró el mismo código a la vez
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.DUPLICATE_CODE, LOCATION, 'createEquipment', { codes: [equipment.code] });
            throw databaseError(error, LOCATION, 'createEquipment');
        }
    }

    async updateEquipment(id: string, changes: EquipmentChanges): Promise<void> {
        try {
            await this.manager.update(ORMEquipment, id, changes);
        } catch (error) {
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.DUPLICATE_CODE, LOCATION, 'updateEquipment', { codes: [changes.code] });
            throw databaseError(error, LOCATION, 'updateEquipment');
        }
    }

    async findRecord(id: string, versionId: string): Promise<EquipmentRecord | null> {
        return this.run('findRecord', async () => {
            const entity = await this.manager.findOne(ORMEquipmentRecord, { where: { id, versionId }, relations: { equipment: true } });
            return entity ? recordWithEquipment(entity) : null;
        });
    }

    async findRecordOfEquipment(versionId: string, equipmentId: string): Promise<EquipmentRecord | null> {
        return this.run('findRecordOfEquipment', async () => {
            const entity = await this.manager.findOne(ORMEquipmentRecord, { where: { versionId, equipmentId }, relations: { equipment: true } });
            return entity ? recordWithEquipment(entity) : null;
        });
    }

    async createRecord(record: NewEquipmentRecord): Promise<string> {
        return this.run('createRecord', async () => (await this.manager.save(this.manager.create(ORMEquipmentRecord, record))).id);
    }

    async updateRecordAttributes(id: string, attributes: Attributes, updatedBy: string): Promise<void> {
        await this.run('updateRecordAttributes', () => this.manager.save(ORMEquipmentRecord, { id, attributes, updatedBy }));
    }

    async deleteRecordOfEquipment(versionId: string, equipmentId: string): Promise<void> {
        await this.run('deleteRecordOfEquipment', () => this.manager.delete(ORMEquipmentRecord, { versionId, equipmentId }));
    }

    async replaceLanAggregates(versionId: string, aggregates: Attributes[]): Promise<void> {
        await this.run('replaceLanAggregates', async () => {
            await this.manager.delete(ORMLanAggregate, { versionId });
            if (aggregates.length)
                await this.manager.save(
                    this.manager.create(
                        ORMLanAggregate,
                        aggregates.map((attributes) => ({ versionId, attributes })),
                    ),
                );
        });
    }

    async findInternetLinks(versionId: string): Promise<InternetLink[]> {
        return this.run('findInternetLinks', async () =>
            (await this.manager.find(ORMInternetLink, { where: { versionId }, order: { linkIdentifier: 'ASC', id: 'ASC' } })).map(toInternetLink),
        );
    }

    async findInternetLink(id: string, versionId: string): Promise<InternetLink | null> {
        return this.run('findInternetLink', async () => {
            const entity = await this.manager.findOneBy(ORMInternetLink, { id, versionId });
            return entity ? toInternetLink(entity) : null;
        });
    }

    async createInternetLink(versionId: string, linkIdentifier: string, attributes: Attributes): Promise<InternetLink> {
        return this.run('createInternetLink', async () =>
            toInternetLink(await this.manager.save(this.manager.create(ORMInternetLink, { versionId, linkIdentifier, attributes }))),
        );
    }

    async updateInternetLink(id: string, linkIdentifier: string, attributes: Attributes): Promise<void> {
        await this.run('updateInternetLink', () => this.manager.save(ORMInternetLink, { id, linkIdentifier, attributes }));
    }

    async renameLinkReferences(versionId: string, fields: LinkReferenceField[], from: string, to: string): Promise<void> {
        await this.run('renameLinkReferences', async () => {
            for (const { context, field } of fields) {
                // field viene de las definiciones fijas de contextos, nunca de la solicitud
                await this.manager
                    .createQueryBuilder()
                    .update(ORMEquipmentRecord)
                    .set({ attributes: () => `jsonb_set(attributes, '{${field}}', to_jsonb(CAST(:to AS text)))` })
                    .where('version_id = :versionId AND context = :context', { versionId, context })
                    .andWhere(`attributes->>'${field}' = :from`, { from })
                    .setParameter('to', to)
                    .execute();
            }
        });
    }

    async createObservations(observations: NewReviewObservation[]): Promise<void> {
        if (!observations.length) return;
        await this.run('createObservations', () => this.manager.insert(ORMReviewObservation, observations));
    }

    async lockTransfer(id: string): Promise<Transfer | null> {
        return this.run('lockTransfer', async () => {
            const entity = await this.manager
                .createQueryBuilder(ORMTransfer, 'transfer')
                .setLock('pessimistic_write')
                .where('transfer.id = :id', { id })
                .getOne();
            return entity ? toTransfer(entity) : null;
        });
    }

    async receiveTransfer(id: string, reception: TransferReception): Promise<Transfer> {
        return this.run('receiveTransfer', async () => {
            const entity = await this.manager.findOneByOrFail(ORMTransfer, { id });
            Object.assign(entity, {
                status: TransferStatus.RECIBIDO,
                receivedBy: reception.by,
                receivedByUsername: reception.username,
                receivedAt: new Date(),
                receptionNotes: reception.notes,
            });
            return toTransfer(await this.manager.save(entity));
        });
    }

    async markBatchImported(id: string): Promise<void> {
        await this.run('markBatchImported', () =>
            this.manager.update(ORMImportBatch, id, { status: ImportBatchStatus.IMPORTADO, importedAt: new Date(), rows: [] }),
        );
    }

    private async run<T>(fn: string, work: () => Promise<T>): Promise<T> {
        try {
            return await work();
        } catch (error) {
            throw databaseError(error, LOCATION, fn);
        }
    }
}
