import { Controller } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload, Transport } from '@nestjs/microservices';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { rpcValidationPipe } from 'lib/validation/rpc-validation.pipe';
import type { Page } from '../../domain/interfaces/audit-filter.interface';
import { CreateAuditEventDto } from '../dtos/create-audit-event.dto';
import { SearchAuditEventsDto } from '../dtos/search-audit-events.dto';
import type { AuditEventView } from '../interfaces/audit-event-view.interface';
import { AuditEventService } from '../services/audit-event.service';

@Controller()
export class AuditController {
    constructor(private readonly auditEventService: AuditEventService) {}

    // Evento asíncrono que emiten los demás microservicios: no hay respuesta
    @EventPattern('CREATE_AUDIT_EVENT', Transport.TCP)
    async record(@Payload('body', rpcValidationPipe) body: CreateAuditEventDto): Promise<void> {
        return this.auditEventService.record(body);
    }

    @MessagePattern('SEARCH_AUDIT_EVENTS', Transport.TCP)
    async search(@Payload('body', rpcValidationPipe) body: SearchAuditEventsDto, @Payload('user') user: AuthUser): Promise<Page<AuditEventView>> {
        const { page, size, search: _search, ...filter } = body;
        return this.auditEventService.search(filter, { page, size }, user);
    }

    @MessagePattern('LIST_AUDIT_ACTIONS', Transport.TCP)
    async actions(): Promise<string[]> {
        return this.auditEventService.actions();
    }
}
