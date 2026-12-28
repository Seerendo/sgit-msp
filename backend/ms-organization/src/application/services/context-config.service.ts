import { Inject, Injectable } from '@nestjs/common';
import type { InventoryContext } from '../../domain/constants/inventory-contexts';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import { CONTEXT_CONFIG_REPOSITORY } from '../../domain/interfaces/context-config.repository.interface';
import type { ContextConfigRepository } from '../../domain/interfaces/context-config.repository.interface';
import { ORG_UNIT_REPOSITORY } from '../../domain/interfaces/org-unit.repository.interface';
import type { OrgUnitRepository } from '../../domain/interfaces/org-unit.repository.interface';
import { contextMatrix, enabledContexts } from '../../domain/services/context-matrix';
import type { ContextMatrixRow } from '../../domain/services/context-matrix';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { UpdateContextConfigDto } from '../dtos/context-config.dto';
import type { RequestContext } from '../interfaces/request-context.interface';

const LOCATION = 'ContextConfigService';

/** ADM-05: contextos de inventario habilitados por tipo de unidad. Deshabilitar no afecta el avance ni borra historia. */
@Injectable()
export class ContextConfigService {
    constructor(
        @Inject(CONTEXT_CONFIG_REPOSITORY) private readonly configRepository: ContextConfigRepository,
        @Inject(ORG_UNIT_REPOSITORY) private readonly unitRepository: OrgUnitRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    async list(): Promise<ContextMatrixRow[]> {
        try {
            return contextMatrix(await this.configRepository.findAll());
        } catch (error) {
            throw toRpcException(error, LOCATION, 'list');
        }
    }

    async update(data: UpdateContextConfigDto, context: RequestContext): Promise<ContextMatrixRow[]> {
        try {
            const before = (await this.configRepository.find(data.unitType, data.context))?.enabled ?? true;
            await this.configRepository.upsert({ unitType: data.unitType, context: data.context, enabled: data.enabled }, context.user?.sub ?? null);
            void this.auditLog.record(context.requestId, {
                action: 'CONTEXT_CONFIG_UPDATED',
                entity: 'context_config',
                entityId: `${data.unitType}:${data.context}`,
                actorId: context.user?.sub,
                actorUsername: context.user?.username,
                before: { enabled: before },
                after: { enabled: data.enabled },
            });
            return contextMatrix(await this.configRepository.findAll());
        } catch (error) {
            throw toRpcException(error, LOCATION, 'update');
        }
    }

    async contextsForUnit(unitId: string): Promise<InventoryContext[]> {
        try {
            const unit = await this.unitRepository.findById(unitId);
            if (!unit) throw rpcError(ErrorMessage.UNIT_NOT_FOUND, LOCATION, 'contextsForUnit');
            return enabledContexts(await this.configRepository.findDisabled(unit.type));
        } catch (error) {
            throw toRpcException(error, LOCATION, 'contextsForUnit');
        }
    }
}
