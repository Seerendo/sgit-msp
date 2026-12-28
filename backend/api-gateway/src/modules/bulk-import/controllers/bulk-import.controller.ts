import { Body, Controller, Get, HttpCode, Param, ParseEnumPipe, ParseUUIDPipe, Post, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { InventoryContext } from 'lib/shared/constants/inventory-contexts';
import { AppModule, CREATE, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { ConfirmImportDto, ValidateImportDto } from '../dto/bulk-import.dto';
import { BulkImportService } from '../services/bulk-import.service';

@ApiTags('Carga masiva')
@ApiBearerAuth()
@Controller('bulk-import')
export class BulkImportController {
    constructor(private readonly bulkImportService: BulkImportService) {}

    @Get('templates/:context')
    @Version('1')
    @SwaggerResponses()
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.BULK_IMPORT, VIEW))
    template(@Param('context', new ParseEnumPipe(InventoryContext)) context: InventoryContext, @Ctx() requestContext: RequestContext) {
        return this.bulkImportService.template(context, requestContext);
    }

    /** IMP-01 / IMP-02 */
    @Post('validate')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.BULK_IMPORT, CREATE))
    validate(@Body() dto: ValidateImportDto, @Ctx() requestContext: RequestContext) {
        return this.bulkImportService.validate(dto, requestContext);
    }

    @Post(':batchId/confirm')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.BULK_IMPORT, CREATE))
    confirm(@Param('batchId', ParseUUIDPipe) batchId: string, @Body() dto: ConfirmImportDto, @Ctx() requestContext: RequestContext) {
        return this.bulkImportService.confirm(batchId, dto.rowVersion, requestContext);
    }
}
