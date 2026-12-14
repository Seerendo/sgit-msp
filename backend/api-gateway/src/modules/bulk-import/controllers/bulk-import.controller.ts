import { Body, Controller, Get, HttpCode, Param, ParseEnumPipe, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CREATE, CurrentUser, InventoryContext, perm, RequirePermissions, VIEW } from 'lib/shared';

import { ConfirmImportDto, ValidateImportDto } from '../dto/bulk-import.dto';
import { BulkImportService } from '../services/bulk-import.service';

@ApiTags('Carga masiva')
@ApiBearerAuth()
@Controller('bulk-import')
export class BulkImportController {
    constructor(private readonly bulkImportService: BulkImportService) {}

    @Get('templates/:context')
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.BULK_IMPORT, VIEW))
    template(@Param('context', new ParseEnumPipe(InventoryContext)) context: InventoryContext, @CurrentUser() user: AuthUser) {
        return this.bulkImportService.template(context, user);
    }

    /** IMP-01 / IMP-02 */
    @Post('validate')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.BULK_IMPORT, CREATE))
    validate(@Body() dto: ValidateImportDto, @CurrentUser() user: AuthUser) {
        return this.bulkImportService.validate(dto, user);
    }

    @Post(':batchId/confirm')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.BULK_IMPORT, CREATE))
    confirm(@Param('batchId', ParseUUIDPipe) batchId: string, @Body() dto: ConfirmImportDto, @CurrentUser() user: AuthUser) {
        return this.bulkImportService.confirm(batchId, dto.rowVersion, user);
    }
}
