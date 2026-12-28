import { Body, Controller, Get, HttpCode, Post, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { AppModule, EXPORT, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { ExportReportDto, ReportQueryDto } from '../dto/reports.dto';
import { ReportsService } from '../services/reports.service';

@ApiTags('Consultas y reportes')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) {}

    /** CON-01 */
    @Get('search')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.REPORT, VIEW))
    search(@Query() query: ReportQueryDto, @Ctx() requestContext: RequestContext) {
        return this.reportsService.search(query, requestContext);
    }

    /** REP-01: Excel (base64) */
    @Post('export')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.REPORT, EXPORT))
    export(@Body() dto: ExportReportDto, @Ctx() requestContext: RequestContext) {
        return this.reportsService.export(dto, requestContext);
    }
}
