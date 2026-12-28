import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_EVENT_REPOSITORY } from '../../domain/interfaces/audit-event.repository.interface';
import type { AuditEventRepository } from '../../domain/interfaces/audit-event.repository.interface';
import type { AuditFilter, Page, Pagination } from '../../domain/interfaces/audit-filter.interface';
import { withoutSecrets } from '../../domain/services/audit-values';
import { isValidRange, toPage } from '../../domain/services/pages';
import { scopedUnitIds } from '../../domain/services/unit-scopes';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateAuditEventDto } from '../dtos/create-audit-event.dto';
import type { AuditEventView } from '../interfaces/audit-event-view.interface';

const LOCATION = 'AuditEventService';

/** Casos de uso del registro de auditoría: registrar eventos y consultarlos dentro del alcance del usuario. */
@Injectable()
export class AuditEventService {
    constructor(@Inject(AUDIT_EVENT_REPOSITORY) private readonly auditEventRepository: AuditEventRepository) {}

    async record(event: CreateAuditEventDto): Promise<void> {
        try {
            await this.auditEventRepository.save({
                occurredAt: event.occurredAt ?? new Date().toISOString(),
                actorId: event.actorId ?? null,
                actorUsername: event.actorUsername ?? null,
                action: event.action,
                entity: event.entity,
                entityId: event.entityId ?? null,
                unitId: event.unitId ?? null,
                before: withoutSecrets(event.before),
                after: withoutSecrets(event.after),
                source: event.source,
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'record');
        }
    }

    async search(filter: Omit<AuditFilter, 'unitScope'>, pagination: Pagination, user: AuthUser | undefined): Promise<Page<AuditEventView>> {
        try {
            if (!isValidRange(filter.from, filter.to)) throw rpcError(ErrorMessage.INVALID_DATE_RANGE, LOCATION, 'search');
            // Usuarios no administradores solo ven eventos de sus unidades asignadas
            const unitScope = scopedUnitIds(user?.profile, user?.unitIds);
            if (unitScope?.length === 0) return toPage([], 0, pagination);
            const [items, total] = await this.auditEventRepository.findPage({ ...filter, unitScope }, pagination);
            return toPage(items, total, pagination);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'search');
        }
    }

    async actions(): Promise<string[]> {
        try {
            return await this.auditEventRepository.findActions();
        } catch (error) {
            throw toRpcException(error, LOCATION, 'actions');
        }
    }
}
