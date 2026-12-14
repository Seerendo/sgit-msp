import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { AuthUser, InventoryVersionStatus } from 'lib/shared';
import { ErrorMessage, RpcConflictException, RpcNotFoundException } from 'lib/shared/errors';

import {
    ContextStateORM,
    EquipmentRecordORM,
    EvaluationAnswerORM,
    InternetLinkORM,
    InventoryORM,
    InventoryVersionORM,
    LanAggregateORM,
} from '../../infrastructure/dbal/entities';
import { InventoryErrors } from '../../infrastructure/errors/error-message.enum';

const EDITABLE = [InventoryVersionStatus.EN_EDICION, InventoryVersionStatus.OBSERVADO];

/** Ciclo de vida del borrador (RN-01, RN-02, RN-14). */
@Injectable()
export class DraftService {
    constructor(
        private readonly dataSource: DataSource,
        private readonly audit: AuditEmitterService,
        @InjectRepository(InventoryORM) private readonly inventories: Repository<InventoryORM>,
        @InjectRepository(InventoryVersionORM) private readonly versions: Repository<InventoryVersionORM>,
    ) {}

    async getInventory(unitId: string, em: EntityManager = this.dataSource.manager) {
        let inventory = await em.findOneBy(InventoryORM, { unitId });
        if (!inventory) {
            await em.createQueryBuilder().insert().into(InventoryORM).values({ unitId }).orIgnore().execute();
            inventory = await em.findOneByOrFail(InventoryORM, { unitId });
        }
        return inventory;
    }

    async findVersion(versionId: string) {
        const v = await this.versions.findOneBy({ id: versionId });
        if (!v) throw new RpcNotFoundException(InventoryErrors.VERSION_NOT_FOUND);
        return v;
    }

    /** Abre (o devuelve) el borrador; si existe versión aprobada, la copia como base. */
    async openDraft(unitId: string, user: AuthUser, em?: EntityManager): Promise<InventoryVersionORM> {
        const run = async (m: EntityManager) => {
            const inventory = await this.getInventory(unitId, m);
            await m.createQueryBuilder(InventoryORM, 'i').setLock('pessimistic_write').where('i.id = :id', { id: inventory.id }).getOne();
            const fresh = await m.findOneByOrFail(InventoryORM, { id: inventory.id });
            if (fresh.draftVersionId) return m.findOneByOrFail(InventoryVersionORM, { id: fresh.draftVersionId });

            const number = fresh.lastNumber + 1;
            const draft = await m.save(
                m.create(InventoryVersionORM, {
                    inventoryId: fresh.id,
                    unitId,
                    number,
                    status: InventoryVersionStatus.EN_EDICION,
                    basedOnVersionId: fresh.currentVersionId,
                    createdBy: user.sub,
                    createdByUsername: user.username,
                }),
            );
            if (fresh.currentVersionId) await this.copyContent(m, fresh.currentVersionId, draft.id);
            await m.update(InventoryORM, fresh.id, { draftVersionId: draft.id, lastNumber: number });
            this.audit.record({
                source: 'ms-inventory',
                action: 'INVENTORY_DRAFT_OPENED',
                entity: 'inventory_version',
                entityId: draft.id,
                unitId,
                actorId: user.sub,
                actorUsername: user.username,
                after: { number },
            });
            return draft;
        };
        return em ? run(em) : this.dataSource.transaction(run);
    }

    /**
     * Devuelve el borrador editable bloqueándolo y verificando la versión esperada (RN-14).
     * Un borrador OBSERVADO vuelve a EN_EDICION al editarse (RN-02).
     */
    async lockEditableDraft(em: EntityManager, unitId: string, expectedRowVersion?: number): Promise<InventoryVersionORM> {
        const inventory = await this.getInventory(unitId, em);
        if (!inventory.draftVersionId) throw new RpcConflictException(InventoryErrors.NO_DRAFT);
        const draft = await em
            .createQueryBuilder(InventoryVersionORM, 'v')
            .setLock('pessimistic_write')
            .where('v.id = :id', { id: inventory.draftVersionId })
            .getOneOrFail();
        if (!EDITABLE.includes(draft.status)) throw new RpcConflictException(InventoryErrors.NOT_EDITABLE);
        if (expectedRowVersion !== undefined && expectedRowVersion !== null && Number(expectedRowVersion) !== draft.rowVersion) {
            throw new RpcConflictException(ErrorMessage.CONCURRENCY, { currentRowVersion: draft.rowVersion });
        }
        return draft;
    }

    /** Marca modificación del borrador: incrementa row_version y normaliza estado. */
    async touch(em: EntityManager, draft: InventoryVersionORM) {
        await em
            .createQueryBuilder()
            .update(InventoryVersionORM)
            .set({ status: InventoryVersionStatus.EN_EDICION, rowVersion: () => 'row_version + 1', updatedAt: () => 'now()' })
            .where('id = :id', { id: draft.id })
            .execute();
        return draft.rowVersion + 1;
    }

    /** Copia el contenido completo de una versión en otra. */
    async copyContent(em: EntityManager, fromVersionId: string, toVersionId: string, excludeEquipmentIds: string[] = []) {
        const answers = await em.findBy(EvaluationAnswerORM, { versionId: fromVersionId });
        if (answers.length)
            await em.insert(
                EvaluationAnswerORM,
                answers.map(({ id: _id, updatedAt: _u, ...a }) => ({ ...a, versionId: toVersionId })),
            );

        const states = await em.findBy(ContextStateORM, { versionId: fromVersionId });
        if (states.length)
            await em.insert(
                ContextStateORM,
                states.map(({ id: _id, ...s }) => ({ ...s, versionId: toVersionId })),
            );

        const records = (await em.findBy(EquipmentRecordORM, { versionId: fromVersionId })).filter(
            (r) => !excludeEquipmentIds.includes(r.equipmentId),
        );
        if (records.length)
            await em.insert(
                EquipmentRecordORM,
                records.map(({ id: _id, updatedAt: _u, equipment: _e, ...r }) => ({ ...r, versionId: toVersionId })),
            );

        const lans = await em.findBy(LanAggregateORM, { versionId: fromVersionId });
        if (lans.length)
            await em.insert(
                LanAggregateORM,
                lans.map(({ id: _id, ...l }) => ({ ...l, versionId: toVersionId })),
            );

        const links = await em.findBy(InternetLinkORM, { versionId: fromVersionId });
        if (links.length)
            await em.insert(
                InternetLinkORM,
                links.map(({ id: _id, ...l }) => ({ ...l, versionId: toVersionId })),
            );
    }

    /** Resuelve "draft" | "current" | <versionId> a una versión concreta de la unidad. */
    async resolveVersion(unitId: string, selector: string = 'current'): Promise<InventoryVersionORM | null> {
        const inventory = await this.getInventory(unitId);
        const id = selector === 'draft' ? inventory.draftVersionId : selector === 'current' ? inventory.currentVersionId : selector;
        if (!id) return null;
        const v = await this.versions.findOneBy({ id, unitId });
        if (!v) throw new RpcNotFoundException(InventoryErrors.VERSION_NOT_FOUND);
        return v;
    }

    versionsOf(unitIds: string[]) {
        return this.versions.find({ where: { unitId: In(unitIds) }, order: { number: 'DESC' } });
    }
}
