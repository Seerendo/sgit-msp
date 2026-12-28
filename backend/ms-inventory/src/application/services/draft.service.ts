import { Inject, Injectable } from '@nestjs/common';
import { EDITABLE_STATUSES, InventoryVersionStatus } from '../../domain/constants/inventory-status';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { InventoryVersion } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository, InventoryTransaction } from '../../domain/interfaces/inventory.repository.interface';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';

const LOCATION = 'DraftService';

/** Ciclo de vida del borrador (RN-01, RN-02, RN-14), compartido por los casos de uso que lo editan. */
@Injectable()
export class DraftService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    // Abre (o devuelve) el borrador de la unidad; si hay versión aprobada, la copia como base
    async open(transaction: InventoryTransaction, unitId: string, actor: AuthUser, requestId: string): Promise<InventoryVersion> {
        const { id } = await transaction.findOrCreateInventory(unitId);
        const inventory = await transaction.lockInventory(id);
        if (inventory.draftVersionId) return transaction.getVersion(inventory.draftVersionId);

        const number = inventory.lastNumber + 1;
        const draft = await transaction.createVersion({
            inventoryId: inventory.id,
            unitId,
            number,
            basedOnVersionId: inventory.currentVersionId,
            createdBy: actor.sub,
            createdByUsername: actor.username,
        });
        if (inventory.currentVersionId) await transaction.copyVersionContent(inventory.currentVersionId, draft.id);
        await transaction.updateInventory(inventory.id, { draftVersionId: draft.id, lastNumber: number });
        void this.auditLog.record(requestId, {
            action: 'INVENTORY_DRAFT_OPENED',
            entity: 'inventory_version',
            entityId: draft.id,
            unitId,
            actorId: actor.sub,
            actorUsername: actor.username,
            after: { number },
        });
        return draft;
    }

    // Borrador editable bloqueado hasta el fin de la transacción, en la versión que el cliente editó (RN-14)
    async lockEditable(transaction: InventoryTransaction, unitId: string, expectedRowVersion: number | undefined): Promise<InventoryVersion> {
        const inventory = await transaction.findOrCreateInventory(unitId);
        if (!inventory.draftVersionId) throw rpcError(ErrorMessage.NO_DRAFT, LOCATION, 'lockEditable');
        const draft = await transaction.lockVersion(inventory.draftVersionId);
        if (!draft) throw rpcError(ErrorMessage.NO_DRAFT, LOCATION, 'lockEditable');
        if (!EDITABLE_STATUSES.includes(draft.status)) throw rpcError(ErrorMessage.NOT_EDITABLE, LOCATION, 'lockEditable');
        if (expectedRowVersion !== undefined && expectedRowVersion !== null && Number(expectedRowVersion) !== draft.rowVersion) {
            throw rpcError(ErrorMessage.CONCURRENCY, LOCATION, 'lockEditable', { currentRowVersion: draft.rowVersion });
        }
        return draft;
    }

    // Marca la modificación del borrador: incrementa rowVersion y un borrador OBSERVADO vuelve a EN_EDICION (RN-02)
    async touch(transaction: InventoryTransaction, draft: InventoryVersion): Promise<number> {
        await transaction.updateVersion(draft.id, { status: InventoryVersionStatus.EN_EDICION });
        return draft.rowVersion + 1;
    }

    // "draft" | "current" | id de versión de la unidad; null si la unidad aún no tiene esa versión
    async resolve(unitId: string, selector: string): Promise<InventoryVersion | null> {
        const inventory = await this.inventoryRepository.findOrCreateInventory(unitId);
        const id = selector === 'draft' ? inventory.draftVersionId : selector === 'current' ? inventory.currentVersionId : selector;
        if (!id) return null;
        const version = await this.inventoryRepository.findVersion(id);
        if (!version || version.unitId !== unitId) throw rpcError(ErrorMessage.VERSION_NOT_FOUND, LOCATION, 'resolve');
        return version;
    }

    async find(versionId: string): Promise<InventoryVersion> {
        const version = await this.inventoryRepository.findVersion(versionId);
        if (!version) throw rpcError(ErrorMessage.VERSION_NOT_FOUND, LOCATION, 'find');
        return version;
    }
}
