import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CurrentUser, perm, RequirePermissions, VIEW } from 'lib/shared';

import { AuditQueryDto } from '../dto/audit.dto';
import { AuditService } from '../services/audit.service';

@ApiTags('Historial y auditoría')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
    constructor(private readonly auditService: AuditService) {}

    @Get('events')
    @RequirePermissions(perm(AppModule.AUDIT, VIEW))
    search(@Query() query: AuditQueryDto, @CurrentUser() user: AuthUser) {
        return this.auditService.search(query, user);
    }

    @Get('actions')
    @RequirePermissions(perm(AppModule.AUDIT, VIEW))
    actions(@CurrentUser() user: AuthUser) {
        return this.auditService.actions(user);
    }
}
