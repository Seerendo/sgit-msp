import { Controller } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';

import { AuditPattern } from 'lib/modules/proxy';
import { AuditEvent, BasePayload } from 'lib/shared';

import { IAuditSearch } from '../../domain/interfaces/audit.interface';
import { AuditService } from '../services/audit.service';

@Controller()
export class AuditController {
    constructor(private readonly auditService: AuditService) {}

    /** Evento asíncrono emitido por el resto de microservicios. */
    @EventPattern(AuditPattern.AUD_RECORD)
    record(@Payload() event: AuditEvent) {
        return this.auditService.record(event);
    }

    @MessagePattern(AuditPattern.AUD_SEARCH)
    search(@Payload() payload: BasePayload<IAuditSearch>) {
        return this.auditService.search(payload.data ?? {}, payload.user);
    }

    @MessagePattern(AuditPattern.AUD_ACTIONS)
    actions() {
        return this.auditService.actions();
    }
}
