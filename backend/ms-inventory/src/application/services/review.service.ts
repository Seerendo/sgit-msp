import { Inject, Injectable } from '@nestjs/common';
import { InventoryVersionStatus } from '../../domain/constants/inventory-status';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { UnitRef } from '../../domain/interfaces/catalog-item.interface';
import { ORGANIZATION_DIRECTORY } from '../../domain/interfaces/directory.interface';
import type { OrganizationDirectory } from '../../domain/interfaces/directory.interface';
import type { Page } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository, InventoryTransaction } from '../../domain/interfaces/inventory.repository.interface';
import { toPage } from '../../domain/services/pages';
import type { InventoryVersion } from '../../domain/interfaces/inventory.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateReviewReturnDto, ListPendingReviewsDto } from '../dtos/operations.dto';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toVersionView } from '../mappers/version-view.mapper';
import type { VersionView } from '../mappers/version-view.mapper';
import { assertUnitAccess, unitScopeOf } from './access';

const LOCATION = 'ReviewService';

/** Revisión de inventarios: REV-01 / REV-02 (RN-02, RN-03, RN-04). */
@Injectable()
export class ReviewService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        @Inject(ORGANIZATION_DIRECTORY) private readonly organizationDirectory: OrganizationDirectory,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    async pending(query: ListPendingReviewsDto, context: RequestContext): Promise<Page<VersionView & { unit: UnitRef | null }>> {
        try {
            const pagination = { page: query.page, size: query.size };
            if (query.unitId) assertUnitAccess(context, query.unitId, LOCATION, 'pending');
            const unitIds = query.unitId ? [query.unitId] : unitScopeOf(context);
            if (unitIds !== null && !unitIds.length) return toPage([], 0, pagination);
            const [versions, total] = await this.inventoryRepository.findPendingReviews(unitIds, pagination);
            const units = await this.organizationDirectory.findUnitsByIds(
                versions.map((version) => version.unitId),
                context.requestId,
            );
            return toPage(
                versions.map((version) => ({ ...toVersionView(version), unit: units[version.unitId] ?? null })),
                total,
                pagination,
            );
        } catch (error) {
            throw toRpcException(error, LOCATION, 'pending');
        }
    }

    // Aprueba la versión completa en una transacción; la anterior se conserva como histórica (RN-04)
    async approve(versionId: string, context: RequestContext): Promise<VersionView> {
        try {
            return await this.inventoryRepository.transaction(async (transaction) => {
                const version = await this.lockPending(transaction, versionId, context, 'approve');
                const actor = assertUnitAccess(context, version.unitId, LOCATION, 'approve');
                if (version.submittedBy === actor.sub || version.createdBy === actor.sub)
                    throw rpcError(ErrorMessage.SELF_APPROVAL, LOCATION, 'approve');

                const inventory = await transaction.lockInventory(version.inventoryId);
                if (inventory.currentVersionId)
                    await transaction.updateVersion(inventory.currentVersionId, { status: InventoryVersionStatus.HISTORICO });
                await transaction.updateVersion(version.id, {
                    status: InventoryVersionStatus.APROBADO,
                    reviewed: { by: actor.sub, username: actor.username },
                });
                await transaction.updateInventory(inventory.id, { currentVersionId: version.id, draftVersionId: null });
                void this.auditLog.record(context.requestId, {
                    action: 'INVENTORY_APPROVED',
                    entity: 'inventory_version',
                    entityId: version.id,
                    unitId: version.unitId,
                    actorId: actor.sub,
                    actorUsername: actor.username,
                    before: { currentVersionId: inventory.currentVersionId },
                    after: { currentVersionId: version.id, number: version.number },
                });
                return toVersionView(await transaction.getVersion(version.id));
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'approve');
        }
    }

    // Devuelve con observaciones obligatorias; habilita la corrección y el reenvío
    async return(data: CreateReviewReturnDto, context: RequestContext): Promise<VersionView> {
        try {
            const observations = data.observations.filter((item) => item.observation.trim());
            if (!observations.length) throw rpcError(ErrorMessage.REVIEW_OBSERVATION_REQUIRED, LOCATION, 'return');
            return await this.inventoryRepository.transaction(async (transaction) => {
                const version = await this.lockPending(transaction, data.versionId, context, 'return');
                const actor = assertUnitAccess(context, version.unitId, LOCATION, 'return');
                await transaction.createObservations(
                    observations.map((item) => ({
                        versionId: version.id,
                        context: item.context ?? null,
                        observation: item.observation.trim(),
                        actorId: actor.sub,
                        actorUsername: actor.username,
                    })),
                );
                await transaction.updateVersion(version.id, {
                    status: InventoryVersionStatus.OBSERVADO,
                    reviewed: { by: actor.sub, username: actor.username },
                });
                void this.auditLog.record(context.requestId, {
                    action: 'INVENTORY_RETURNED',
                    entity: 'inventory_version',
                    entityId: version.id,
                    unitId: version.unitId,
                    actorId: actor.sub,
                    actorUsername: actor.username,
                    after: { observations },
                });
                return toVersionView(await transaction.getVersion(version.id));
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'return');
        }
    }

    // Versión bloqueada, de una unidad asignada y pendiente de revisión
    private async lockPending(transaction: InventoryTransaction, versionId: string, context: RequestContext, fn: string): Promise<InventoryVersion> {
        const version = await transaction.lockVersion(versionId);
        if (!version) throw rpcError(ErrorMessage.VERSION_NOT_FOUND, LOCATION, fn);
        assertUnitAccess(context, version.unitId, LOCATION, fn);
        if (version.status !== InventoryVersionStatus.PENDIENTE_REVISION) throw rpcError(ErrorMessage.NOT_PENDING, LOCATION, fn);
        return version;
    }
}
