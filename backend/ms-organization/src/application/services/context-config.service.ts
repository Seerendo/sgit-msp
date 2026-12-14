import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { AuthUser, InventoryContext, UnitType } from 'lib/shared';
import { RpcNotFoundException } from 'lib/shared/errors';

import { IContextConfigData } from '../../domain/interfaces/organization.interface';
import { ContextConfigORM, OrgUnitORM } from '../../infrastructure/dbal/entities';
import { OrganizationErrors } from '../../infrastructure/errors/error-message.enum';

@Injectable()
export class ContextConfigService {
    constructor(
        @InjectRepository(ContextConfigORM) private readonly configs: Repository<ContextConfigORM>,
        @InjectRepository(OrgUnitORM) private readonly units: Repository<OrgUnitORM>,
        private readonly audit: AuditEmitterService,
    ) {}

    /** Matriz completa tipo de unidad × contexto (por defecto habilitado). */
    async list() {
        const rows = await this.configs.find();
        return Object.values(UnitType).map((unitType) => ({
            unitType,
            contexts: Object.values(InventoryContext).map((context) => ({
                context,
                enabled: rows.find((r) => r.unitType === unitType && r.context === context)?.enabled ?? true,
            })),
        }));
    }

    /** ADM-05: los contextos deshabilitados no afectan avance ni eliminan historia. */
    async set(data: IContextConfigData, actor: AuthUser) {
        const existing = await this.configs.findOneBy({ unitType: data.unitType, context: data.context });
        const before = existing?.enabled ?? true;
        await this.configs.upsert({ unitType: data.unitType, context: data.context, enabled: data.enabled, updatedBy: actor?.sub }, [
            'unitType',
            'context',
        ]);
        this.audit.record({
            source: 'ms-organization',
            action: 'CONTEXT_CONFIG_UPDATED',
            entity: 'context_config',
            entityId: `${data.unitType}:${data.context}`,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            before: { enabled: before },
            after: { enabled: data.enabled },
        });
        return this.list();
    }

    async contextsForUnit(unitId: string): Promise<InventoryContext[]> {
        const unit = await this.units.findOneBy({ id: unitId });
        if (!unit) throw new RpcNotFoundException(OrganizationErrors.UNIT_NOT_FOUND);
        const disabled = await this.configs.find({ where: { unitType: unit.type, enabled: false } });
        return Object.values(InventoryContext).filter((c) => !disabled.some((d) => d.context === c));
    }
}
