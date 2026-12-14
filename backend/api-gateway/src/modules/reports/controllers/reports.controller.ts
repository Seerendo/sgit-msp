import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CurrentUser, EXPORT, perm, RequirePermissions, VIEW } from 'lib/shared';

import { ExportReportDto, ReportQueryDto } from '../dto/reports.dto';
import { ReportsService } from '../services/reports.service';

@ApiTags('Consultas y reportes')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) {}

    /** CON-01 */
    @Get('search')
    @RequirePermissions(perm(AppModule.REPORT, VIEW))
    search(@Query() query: ReportQueryDto, @CurrentUser() user: AuthUser) {
        return this.reportsService.search(query, user);
    }

    /** REP-01: Excel (base64) */
    @Post('export')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.REPORT, EXPORT))
    export(@Body() dto: ExportReportDto, @CurrentUser() user: AuthUser) {
        return this.reportsService.export(dto, user);
    }
}
