import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { assertUnitAccess, AuthUser, pageParams, scopedUnitIds, toPaginated, TransferStatus } from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcNotFoundException } from 'lib/shared/errors';

import { ITransferRequestData } from '../../domain/interfaces/inventory.interface';
import { EquipmentORM, EquipmentRecordORM, TransferORM } from '../../infrastructure/dbal/entities';
import { InventoryErrors } from '../../infrastructure/errors/error-message.enum';
import { CatalogProxy } from '../../infrastructure/proxies/catalog.proxy';
import { OrganizationProxy } from '../../infrastructure/proxies/organization.proxy';
import { DraftService } from './draft.service';

/** Traslados en lugar de eliminación (RN-10): conserva ID, historial y propietario. */
@Injectable()
export class TransferService {
    constructor(
        private readonly dataSource: DataSource,
        private readonly drafts: DraftService,
        private readonly organization: OrganizationProxy,
        private readonly catalog: CatalogProxy,
        private readonly audit: AuditEmitterService,
        @InjectRepository(TransferORM) private readonly transfers: Repository<TransferORM>,
        @InjectRepository(EquipmentORM) private readonly equipment: Repository<EquipmentORM>,
    ) {}

    /** TRA-01: valida origen, destino distinto, código libre en destino y ausencia de traslado pendiente. */
    async request(data: ITransferRequestData, user: AuthUser) {
        const eq = await this.equipment.findOneBy({ id: data.equipmentId });
        if (!eq) throw new RpcNotFoundException(InventoryErrors.EQUIPMENT_NOT_FOUND);
        assertUnitAccess(user, eq.unitId);
        if (eq.unitId === data.destinationUnitId) throw new RpcBadRequestException(InventoryErrors.TRANSFER_SAME_UNIT);
        const [dest] = await this.organization.unitsByIds([data.destinationUnitId]);
        if (!dest) throw new RpcNotFoundException('Unidad de destino no encontrada');
        const reason = (await this.catalog.itemsByIds([data.reasonId]))[data.reasonId];
        if (!reason || reason.catalogCode !== 'TRANSFER_REASON') throw new RpcBadRequestException('Motivo de traslado inválido');

        if (await this.transfers.existsBy({ equipmentId: eq.id, status: TransferStatus.SOLICITADO }))
            throw new RpcConflictException(InventoryErrors.TRANSFER_PENDING);
        if (await this.equipment.existsBy({ unitId: data.destinationUnitId, code: eq.code }))
            throw new RpcConflictException(InventoryErrors.TRANSFER_CODE_TAKEN);

        const transfer = await this.transfers.save(
            this.transfers.create({
                equipmentId: eq.id,
                equipmentCode: eq.code,
                originUnitId: eq.unitId,
                destinationUnitId: data.destinationUnitId,
                transferDate: data.transferDate,
                reasonId: data.reasonId,
                notes: data.notes?.trim() || null,
                requestedBy: user.sub,
                requestedByUsername: user.username,
            }),
        );
        this.audit.record({
            source: 'ms-inventory',
            action: 'TRANSFER_REQUESTED',
            entity: 'transfer',
            entityId: transfer.id,
            unitId: eq.unitId,
            actorId: user.sub,
            actorUsername: user.username,
            after: transfer,
        });
        return transfer;
    }

    /** TRA-02: confirma recepción y actualiza ubicación de forma atómica. */
    async receive(transferId: string, notes: string | undefined, user: AuthUser) {
        return this.dataSource.transaction(async (em) => {
            const t = await em.createQueryBuilder(TransferORM, 't').setLock('pessimistic_write').where('t.id = :transferId', { transferId }).getOne();
            if (!t) throw new RpcNotFoundException(InventoryErrors.TRANSFER_NOT_FOUND);
            assertUnitAccess(user, t.destinationUnitId);
            if (t.status !== TransferStatus.SOLICITADO) throw new RpcConflictException(InventoryErrors.TRANSFER_NOT_PENDING);
            if (await em.existsBy(EquipmentORM, { unitId: t.destinationUnitId, code: t.equipmentCode }))
                throw new RpcConflictException(InventoryErrors.TRANSFER_CODE_TAKEN);

            // Atributos vigentes del equipo en la unidad de origen (borrador o última aprobada)
            const originInv = await this.drafts.getInventory(t.originUnitId, em);
            const sourceVersionId = originInv.draftVersionId ?? originInv.currentVersionId;
            const sourceRecord = sourceVersionId
                ? await em.findOneBy(EquipmentRecordORM, { versionId: sourceVersionId, equipmentId: t.equipmentId })
                : null;

            // Origen: el equipo deja de figurar en su próximo inventario (no se borra la historia)
            const originDraft = await this.drafts.openDraft(t.originUnitId, user, em);
            await em.delete(EquipmentRecordORM, { versionId: originDraft.id, equipmentId: t.equipmentId });
            await this.drafts.touch(em, originDraft);

            // Destino: se incorpora al borrador conservando ID, propietario y características
            const destDraft = await this.drafts.openDraft(t.destinationUnitId, user, em);
            const eq = await em.findOneByOrFail(EquipmentORM, { id: t.equipmentId });
            await em.update(EquipmentORM, eq.id, { unitId: t.destinationUnitId });
            await em.insert(EquipmentRecordORM, {
                versionId: destDraft.id,
                equipmentId: eq.id,
                context: eq.context,
                attributes: sourceRecord?.attributes ?? { code: eq.code, ownerId: eq.ownerId },
                updatedBy: user.sub,
            });
            await this.drafts.touch(em, destDraft);

            Object.assign(t, {
                status: TransferStatus.RECIBIDO,
                receivedBy: user.sub,
                receivedByUsername: user.username,
                receivedAt: new Date(),
                receptionNotes: notes?.trim() || null,
            });
            await em.save(t);
            this.audit.record({
                source: 'ms-inventory',
                action: 'TRANSFER_RECEIVED',
                entity: 'equipment',
                entityId: eq.id,
                unitId: t.destinationUnitId,
                actorId: user.sub,
                actorUsername: user.username,
                before: { unitId: t.originUnitId },
                after: { unitId: t.destinationUnitId, transferId: t.id },
            });
            return t;
        });
    }

    async cancel(transferId: string, user: AuthUser) {
        const t = await this.transfers.findOneBy({ id: transferId });
        if (!t) throw new RpcNotFoundException(InventoryErrors.TRANSFER_NOT_FOUND);
        assertUnitAccess(user, t.originUnitId);
        if (t.status !== TransferStatus.SOLICITADO) throw new RpcConflictException(InventoryErrors.TRANSFER_NOT_PENDING);
        t.status = TransferStatus.CANCELADO;
        await this.transfers.save(t);
        this.audit.record({
            source: 'ms-inventory',
            action: 'TRANSFER_CANCELLED',
            entity: 'transfer',
            entityId: t.id,
            unitId: t.originUnitId,
            actorId: user.sub,
            actorUsername: user.username,
        });
        return t;
    }

    async list(params: { status?: TransferStatus; direction?: 'in' | 'out'; equipmentId?: string; page?: number; size?: number }, user: AuthUser) {
        const { page, size, skip, take } = pageParams(params.page, params.size);
        const qb = this.transfers.createQueryBuilder('t');
        const scope = scopedUnitIds(user);
        if (scope !== null) {
            if (!scope.length) return toPaginated([], 0, page, size);
            const col =
                params.direction === 'in'
                    ? ['t.destination_unit_id']
                    : params.direction === 'out'
                      ? ['t.origin_unit_id']
                      : ['t.origin_unit_id', 't.destination_unit_id'];
            qb.andWhere(new Brackets((w) => col.forEach((c) => w.orWhere(`${c} IN (:...scope)`, { scope }))));
        }
        if (params.status) qb.andWhere('t.status = :status', { status: params.status });
        if (params.equipmentId) qb.andWhere('t.equipment_id = :eid', { eid: params.equipmentId });
        const [rows, total] = await qb.orderBy('t.createdAt', 'DESC').skip(skip).take(take).getManyAndCount();
        const units = await this.organization.unitMap(rows.flatMap((r) => [r.originUnitId, r.destinationUnitId]));
        const reasons = await this.catalog.itemsByIds(rows.map((r) => r.reasonId));
        return toPaginated(
            rows.map((r) => ({
                ...r,
                originUnit: units[r.originUnitId] ?? null,
                destinationUnit: units[r.destinationUnitId] ?? null,
                reason: reasons[r.reasonId]?.name,
            })),
            total,
            page,
            size,
        );
    }

    /** Búsqueda de equipo por código para solicitar traslado (TRA-01). */
    async searchEquipment(params: { unitId: string; code: string }, user: AuthUser) {
        assertUnitAccess(user, params.unitId);
        return this.equipment
            .createQueryBuilder('e')
            .where('e.unit_id = :unitId', { unitId: params.unitId })
            .andWhere('e.code ILIKE :code', { code: `%${params.code ?? ''}%` })
            .orderBy('e.code')
            .take(20)
            .getMany();
    }
}
