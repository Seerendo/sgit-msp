import { Inject, Injectable } from '@nestjs/common';
import { CatalogCode } from '../../domain/constants/catalog-codes';
import { TransferStatus } from '../../domain/constants/inventory-status';
import { EQUIPMENT_SEARCH_LIMIT } from '../../domain/constants/limits';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { UnitRef } from '../../domain/interfaces/catalog-item.interface';
import { ORGANIZATION_DIRECTORY } from '../../domain/interfaces/directory.interface';
import type { OrganizationDirectory } from '../../domain/interfaces/directory.interface';
import type { Equipment, Page } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { TRANSFER_REPOSITORY } from '../../domain/interfaces/transfer.interface';
import type { Transfer, TransferRepository } from '../../domain/interfaces/transfer.interface';
import { toPage } from '../../domain/services/pages';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateTransferDto, CreateTransferReceiptDto, ListTransfersDto, SearchEquipmentDto } from '../dtos/operations.dto';
import type { RequestContext } from '../interfaces/request-context.interface';
import { assertUnitAccess, unitScopeOf } from './access';
import { CatalogLookupService } from './catalog-lookup.service';
import { DraftService } from './draft.service';

const LOCATION = 'TransferService';

export interface TransferView extends Transfer {
    originUnit: UnitRef | null;
    destinationUnit: UnitRef | null;
    reason?: string;
}

/** Traslados en lugar de eliminación (RN-10): conservan id, historial y propietario. */
@Injectable()
export class TransferService {
    constructor(
        @Inject(TRANSFER_REPOSITORY) private readonly transferRepository: TransferRepository,
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        @Inject(ORGANIZATION_DIRECTORY) private readonly organizationDirectory: OrganizationDirectory,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
        private readonly draftService: DraftService,
        private readonly catalogLookup: CatalogLookupService,
    ) {}

    // TRA-01: origen asignado, destino distinto y existente, motivo válido, código libre en destino y sin traslado pendiente
    async request(data: CreateTransferDto, context: RequestContext): Promise<Transfer> {
        try {
            const equipment = await this.inventoryRepository.findEquipment(data.equipmentId);
            if (!equipment) throw rpcError(ErrorMessage.EQUIPMENT_NOT_FOUND, LOCATION, 'request');
            const actor = assertUnitAccess(context, equipment.unitId, LOCATION, 'request');
            if (equipment.unitId === data.destinationUnitId) throw rpcError(ErrorMessage.TRANSFER_SAME_UNIT, LOCATION, 'request');
            const units = await this.organizationDirectory.findUnitsByIds([data.destinationUnitId], context.requestId);
            if (!units[data.destinationUnitId]) throw rpcError(ErrorMessage.DESTINATION_UNIT_NOT_FOUND, LOCATION, 'request');
            const reason = (await this.catalogLookup.itemsByIds([data.reasonId], context.requestId))[data.reasonId];
            if (reason?.catalogCode !== String(CatalogCode.TRANSFER_REASON))
                throw rpcError(ErrorMessage.INVALID_TRANSFER_REASON, LOCATION, 'request');
            if (await this.transferRepository.existsPending(equipment.id)) throw rpcError(ErrorMessage.TRANSFER_PENDING, LOCATION, 'request');
            if (await this.inventoryRepository.existsEquipmentCode(data.destinationUnitId, equipment.code))
                throw rpcError(ErrorMessage.TRANSFER_CODE_TAKEN, LOCATION, 'request');

            const transfer = await this.transferRepository.create({
                equipmentId: equipment.id,
                equipmentCode: equipment.code,
                originUnitId: equipment.unitId,
                destinationUnitId: data.destinationUnitId,
                transferDate: data.transferDate,
                reasonId: data.reasonId,
                notes: data.notes?.trim() || null,
                requestedBy: actor.sub,
                requestedByUsername: actor.username,
            });
            void this.auditLog.record(context.requestId, {
                action: 'TRANSFER_REQUESTED',
                entity: 'transfer',
                entityId: transfer.id,
                unitId: equipment.unitId,
                actorId: actor.sub,
                actorUsername: actor.username,
                after: { ...transfer },
            });
            return transfer;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'request');
        }
    }

    // TRA-02: confirma la recepción y mueve el equipo de forma atómica
    async receive(data: CreateTransferReceiptDto, context: RequestContext): Promise<Transfer> {
        try {
            return await this.inventoryRepository.transaction(async (transaction) => {
                const transfer = await transaction.lockTransfer(data.transferId);
                if (!transfer) throw rpcError(ErrorMessage.TRANSFER_NOT_FOUND, LOCATION, 'receive');
                const actor = assertUnitAccess(context, transfer.destinationUnitId, LOCATION, 'receive');
                if (transfer.status !== TransferStatus.SOLICITADO) throw rpcError(ErrorMessage.TRANSFER_NOT_PENDING, LOCATION, 'receive');
                if (await transaction.existsEquipmentCode(transfer.destinationUnitId, transfer.equipmentCode))
                    throw rpcError(ErrorMessage.TRANSFER_CODE_TAKEN, LOCATION, 'receive');

                // Atributos vigentes del equipo en la unidad de origen (borrador o última aprobada)
                const origin = await transaction.findOrCreateInventory(transfer.originUnitId);
                const sourceVersionId = origin.draftVersionId ?? origin.currentVersionId;
                const sourceRecord = sourceVersionId ? await transaction.findRecordOfEquipment(sourceVersionId, transfer.equipmentId) : null;

                // Origen: el equipo deja de figurar en su próximo inventario; la historia no se borra
                const originDraft = await this.draftService.open(transaction, transfer.originUnitId, actor, context.requestId);
                await transaction.deleteRecordOfEquipment(originDraft.id, transfer.equipmentId);
                await this.draftService.touch(transaction, originDraft);

                // Destino: se incorpora al borrador conservando id, propietario y características
                const destinationDraft = await this.draftService.open(transaction, transfer.destinationUnitId, actor, context.requestId);
                const equipment = await transaction.findEquipment(transfer.equipmentId);
                await transaction.updateEquipment(equipment.id, { unitId: transfer.destinationUnitId });
                await transaction.createRecord({
                    versionId: destinationDraft.id,
                    equipmentId: equipment.id,
                    context: equipment.context,
                    attributes: sourceRecord?.attributes ?? { code: equipment.code, ownerId: equipment.ownerId },
                    updatedBy: actor.sub,
                });
                await this.draftService.touch(transaction, destinationDraft);

                const received = await transaction.receiveTransfer(transfer.id, {
                    by: actor.sub,
                    username: actor.username,
                    notes: data.notes?.trim() || null,
                });
                void this.auditLog.record(context.requestId, {
                    action: 'TRANSFER_RECEIVED',
                    entity: 'equipment',
                    entityId: equipment.id,
                    unitId: transfer.destinationUnitId,
                    actorId: actor.sub,
                    actorUsername: actor.username,
                    before: { unitId: transfer.originUnitId },
                    after: { unitId: transfer.destinationUnitId, transferId: transfer.id },
                });
                return received;
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'receive');
        }
    }

    async cancel(transferId: string, context: RequestContext): Promise<Transfer> {
        try {
            const transfer = await this.transferRepository.findById(transferId);
            if (!transfer) throw rpcError(ErrorMessage.TRANSFER_NOT_FOUND, LOCATION, 'cancel');
            const actor = assertUnitAccess(context, transfer.originUnitId, LOCATION, 'cancel');
            if (transfer.status !== TransferStatus.SOLICITADO) throw rpcError(ErrorMessage.TRANSFER_NOT_PENDING, LOCATION, 'cancel');
            const cancelled = await this.transferRepository.cancel(transfer.id);
            void this.auditLog.record(context.requestId, {
                action: 'TRANSFER_CANCELLED',
                entity: 'transfer',
                entityId: transfer.id,
                unitId: transfer.originUnitId,
                actorId: actor.sub,
                actorUsername: actor.username,
            });
            return cancelled;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'cancel');
        }
    }

    async list(query: ListTransfersDto, context: RequestContext): Promise<Page<TransferView>> {
        try {
            const pagination = { page: query.page, size: query.size };
            const unitScope = unitScopeOf(context);
            if (unitScope !== null && !unitScope.length) return toPage([], 0, pagination);
            const [transfers, total] = await this.transferRepository.findPage(
                { status: query.status, direction: query.direction, equipmentId: query.equipmentId, unitScope },
                pagination,
            );
            const [units, reasons] = await Promise.all([
                this.organizationDirectory.findUnitsByIds(
                    transfers.flatMap((transfer) => [transfer.originUnitId, transfer.destinationUnitId]),
                    context.requestId,
                ),
                this.catalogLookup.itemsByIds(
                    transfers.map((transfer) => transfer.reasonId),
                    context.requestId,
                ),
            ]);
            return toPage(
                transfers.map((transfer) => ({
                    ...transfer,
                    originUnit: units[transfer.originUnitId] ?? null,
                    destinationUnit: units[transfer.destinationUnitId] ?? null,
                    reason: reasons[transfer.reasonId]?.name,
                })),
                total,
                pagination,
            );
        } catch (error) {
            throw toRpcException(error, LOCATION, 'list');
        }
    }

    // TRA-01: búsqueda de equipos por código para solicitar un traslado
    async searchEquipment(query: SearchEquipmentDto, context: RequestContext): Promise<Equipment[]> {
        try {
            assertUnitAccess(context, query.unitId, LOCATION, 'searchEquipment');
            return await this.inventoryRepository.searchEquipment(query.unitId, query.code, EQUIPMENT_SEARCH_LIMIT);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'searchEquipment');
        }
    }
}
