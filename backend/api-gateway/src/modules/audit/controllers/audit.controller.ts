import { Controller, Get, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { AppModule, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { AuditQueryDto } from '../dto/audit.dto';
import { AuditService } from '../services/audit.service';

@ApiTags('Historial y auditoría')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
    constructor(private readonly auditService: AuditService) {}

    @Get('events')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.AUDIT, VIEW))
    search(@Query() query: AuditQueryDto, @Ctx() requestContext: RequestContext) {
        return this.auditService.search(query, requestContext);
    }

    @Get('actions')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.AUDIT, VIEW))
    actions(@Ctx() requestContext: RequestContext) {
        return this.auditService.actions(requestContext);
    }
}
