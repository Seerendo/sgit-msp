import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { assertUnitAccess, AuthUser, InventoryVersionStatus, pageParams, scopedUnitIds, toPaginated } from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcForbiddenException } from 'lib/shared/errors';

import { IReviewReturnData } from '../../domain/interfaces/inventory.interface';
import { InventoryORM, InventoryVersionORM, ReviewObservationORM } from '../../infrastructure/dbal/entities';
import { InventoryErrors } from '../../infrastructure/errors/error-message.enum';
import { OrganizationProxy } from '../../infrastructure/proxies/organization.proxy';
import { InventoryService } from './inventory.service';

/** REV-01 / REV-02 (RN-02, RN-03, RN-04). */
@Injectable()
export class ReviewService {
    constructor(
        private readonly dataSource: DataSource,
        private readonly inventoryService: InventoryService,
        private readonly organization: OrganizationProxy,
        private readonly audit: AuditEmitterService,
        @InjectRepository(InventoryVersionORM) private readonly versions: Repository<InventoryVersionORM>,
    ) {}

    async pending(params: { page?: number; size?: number; unitId?: string }, user: AuthUser) {
        const { page, size, skip, take } = pageParams(params.page, params.size);
        const scope = scopedUnitIds(user);
        if (scope !== null && !scope.length) return toPaginated([], 0, page, size);
        const where: any = { status: InventoryVersionStatus.PENDIENTE_REVISION };
        if (params.unitId) where.unitId = params.unitId;
        else if (scope) where.unitId = In(scope);
        if (params.unitId) assertUnitAccess(user, params.unitId);

        const [rows, total] = await this.versions.findAndCount({ where, order: { submittedAt: 'ASC' }, skip, take });
        const units = await this.organization.unitMap(rows.map((r) => r.unitId));
        return toPaginated(
            rows.map((v) => ({ ...this.inventoryService.versionView(v), unit: units[v.unitId] ?? null })),
            total,
            page,
            size,
        );
    }

    /** Aprueba la versión completa en una transacción y conserva la anterior (RN-04). */
    async approve(versionId: string, user: AuthUser) {
        return this.dataSource.transaction(async (em) => {
            const version = await em
                .createQueryBuilder(InventoryVersionORM, 'v')
                .setLock('pessimistic_write')
                .where('v.id = :versionId', { versionId })
                .getOne();
            if (!version) throw new RpcBadRequestException(InventoryErrors.VERSION_NOT_FOUND);
            assertUnitAccess(user, version.unitId);
            if (version.status !== InventoryVersionStatus.PENDIENTE_REVISION) throw new RpcConflictException(InventoryErrors.NOT_PENDING);
            if (version.submittedBy === user.sub || version.createdBy === user.sub) throw new RpcForbiddenException(InventoryErrors.SELF_APPROVAL);

            const inventory = await em.findOneByOrFail(InventoryORM, { id: version.inventoryId });
            if (inventory.currentVersionId)
                await em.update(InventoryVersionORM, inventory.currentVersionId, { status: InventoryVersionStatus.HISTORICO });
            await em.update(InventoryVersionORM, version.id, {
                status: InventoryVersionStatus.APROBADO,
                reviewedAt: new Date(),
                reviewedBy: user.sub,
                reviewedByUsername: user.username,
            });
            await em.update(InventoryORM, inventory.id, { currentVersionId: version.id, draftVersionId: null });
            this.audit.record({
                source: 'ms-inventory',
                action: 'INVENTORY_APPROVED',
                entity: 'inventory_version',
                entityId: version.id,
                unitId: version.unitId,
                actorId: user.sub,
                actorUsername: user.username,
                before: { currentVersionId: inventory.currentVersionId },
                after: { currentVersionId: version.id, number: version.number },
            });
            return this.inventoryService.versionView(await em.findOneByOrFail(InventoryVersionORM, { id: version.id }));
        });
    }

    /** Devuelve con observaciones obligatorias; habilita corrección y reenvío. */
    async return({ versionId, observations }: IReviewReturnData, user: AuthUser) {
        const clean = (observations ?? []).filter((o) => o.observation?.trim());
        if (!clean.length) throw new RpcBadRequestException('Debe registrar al menos una observación');
        return this.dataSource.transaction(async (em) => {
            const version = await em
                .createQueryBuilder(InventoryVersionORM, 'v')
                .setLock('pessimistic_write')
                .where('v.id = :versionId', { versionId })
                .getOne();
            if (!version) throw new RpcBadRequestException(InventoryErrors.VERSION_NOT_FOUND);
            assertUnitAccess(user, version.unitId);
            if (version.status !== InventoryVersionStatus.PENDIENTE_REVISION) throw new RpcConflictException(InventoryErrors.NOT_PENDING);

            await em.insert(
                ReviewObservationORM,
                clean.map((o) => ({
                    versionId,
                    context: o.context ?? null,
                    observation: o.observation.trim(),
                    actorId: user.sub,
                    actorUsername: user.username,
                })),
            );
            await em
                .createQueryBuilder()
                .update(InventoryVersionORM)
                .set({
                    status: InventoryVersionStatus.OBSERVADO,
                    reviewedAt: new Date(),
                    reviewedBy: user.sub,
                    reviewedByUsername: user.username,
                    rowVersion: () => 'row_version + 1',
                })
                .where('id = :versionId', { versionId })
                .execute();
            this.audit.record({
                source: 'ms-inventory',
                action: 'INVENTORY_RETURNED',
                entity: 'inventory_version',
                entityId: versionId,
                unitId: version.unitId,
                actorId: user.sub,
                actorUsername: user.username,
                after: { observations: clean },
            });
            return this.inventoryService.versionView(await em.findOneByOrFail(InventoryVersionORM, { id: versionId }));
        });
    }
}
