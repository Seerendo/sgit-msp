import { Body, Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CREATE, CurrentUser, EDIT, InventoryContext, perm, RequirePermissions, SUBMIT, VIEW } from 'lib/shared';

import { SwaggerResponses } from '../../common/decorators/swagger-responses';
import {
    CreateEquipmentDto,
    CreateGroupedEquipmentDto,
    DashboardQueryDto,
    EquipmentSearchDto,
    SaveEvaluationDto,
    SaveInternetLinkDto,
    SaveLanDto,
    SubmitDto,
    UpdateEquipmentDto,
    VersionQueryDto,
} from '../dto/inventories.dto';
import { InventoriesService } from '../services/inventories.service';

const ContextPipe = new ParseEnumPipe(InventoryContext);

@ApiTags('Inventarios')
@ApiBearerAuth()
@Controller('inventories')
export class InventoriesController {
    constructor(private readonly inventoriesService: InventoriesService) {}

    /** Definición de los 8 contextos (campos, preguntas, catálogos) para formularios dinámicos. */
    @Get('contexts')
    contexts(@CurrentUser() user: AuthUser) {
        return this.inventoriesService.contexts(user);
    }

    /** INI-01 */
    @Get('dashboard')
    @RequirePermissions(perm(AppModule.DASHBOARD, VIEW))
    dashboard(@Query() query: DashboardQueryDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.dashboard(query.unitId, user);
    }

    @Get('versions/:versionId')
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    versionDetail(@Param('versionId', ParseUUIDPipe) versionId: string, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.versionDetail(versionId, user);
    }

    /** HIS-01 "Comparar": diferencias de la versión :versionId a la versión :otherId (misma unidad). */
    @Get('versions/:versionId/compare/:otherId')
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    compareVersions(
        @Param('versionId', ParseUUIDPipe) versionId: string,
        @Param('otherId', ParseUUIDPipe) otherId: string,
        @CurrentUser() user: AuthUser,
    ) {
        return this.inventoriesService.compareVersions(versionId, otherId, user);
    }

    /** INV-00 */
    @Get(':unitId')
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    summary(@Param('unitId', ParseUUIDPipe) unitId: string, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.summary(unitId, user);
    }

    @Post(':unitId/draft')
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    openDraft(@Param('unitId', ParseUUIDPipe) unitId: string, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.openDraft(unitId, user);
    }

    @Get(':unitId/versions')
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    versions(@Param('unitId', ParseUUIDPipe) unitId: string, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.versions(unitId, user);
    }

    /** INV-01/02/05/06 (preguntas) */
    @Get(':unitId/contexts/:context/evaluation')
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    evaluation(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('context', ContextPipe) context: InventoryContext,
        @Query() query: VersionQueryDto,
        @CurrentUser() user: AuthUser,
    ) {
        return this.inventoriesService.evaluation(unitId, context, query.version ?? 'draft', user);
    }

    @Put(':unitId/contexts/:context/evaluation')
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    @SwaggerResponses([{ status: 409, description: 'Conflicto de concurrencia (RN-14)' }])
    saveEvaluation(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('context', ContextPipe) context: InventoryContext,
        @Body() dto: SaveEvaluationDto,
        @CurrentUser() user: AuthUser,
    ) {
        return this.inventoriesService.saveEvaluation(unitId, context, dto, user);
    }

    /** Registros del contexto (equipos, agregados LAN o enlaces) */
    @Get(':unitId/contexts/:context/items')
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    items(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('context', ContextPipe) context: InventoryContext,
        @Query() query: VersionQueryDto,
        @CurrentUser() user: AuthUser,
    ) {
        return this.inventoriesService.items(unitId, context, query.version ?? 'draft', user);
    }

    @Get(':unitId/equipment/search')
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    searchEquipment(@Param('unitId', ParseUUIDPipe) unitId: string, @Query() query: EquipmentSearchDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.searchEquipment(unitId, query.code, user);
    }

    /** INV-03/04/06/07 individual */
    @Post(':unitId/equipment')
    @RequirePermissions(perm(AppModule.INVENTORY, CREATE))
    createEquipment(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: CreateEquipmentDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.createEquipment(unitId, dto, user);
    }

    /** INV-09 agrupado */
    @Post(':unitId/equipment/grouped')
    @RequirePermissions(perm(AppModule.INVENTORY, CREATE))
    createGrouped(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: CreateGroupedEquipmentDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.createGrouped(unitId, dto, user);
    }

    @Patch(':unitId/equipment/:recordId')
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    updateEquipment(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('recordId', ParseUUIDPipe) recordId: string,
        @Body() dto: UpdateEquipmentDto,
        @CurrentUser() user: AuthUser,
    ) {
        return this.inventoriesService.updateEquipment(unitId, recordId, dto, user);
    }

    /** INV-05 agregados */
    @Put(':unitId/lan')
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    saveLan(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: SaveLanDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.saveLan(unitId, dto, user);
    }

    /** INV-08 */
    @Post(':unitId/internet-links')
    @RequirePermissions(perm(AppModule.INVENTORY, CREATE))
    createLink(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: SaveInternetLinkDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.saveLink(unitId, undefined, dto, user);
    }

    @Patch(':unitId/internet-links/:linkId')
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    updateLink(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('linkId', ParseUUIDPipe) linkId: string,
        @Body() dto: SaveInternetLinkDto,
        @CurrentUser() user: AuthUser,
    ) {
        return this.inventoriesService.saveLink(unitId, linkId, dto, user);
    }

    /** INV-00: enviar a revisión */
    @Post(':unitId/submit')
    @RequirePermissions(perm(AppModule.INVENTORY, SUBMIT))
    @SwaggerResponses([{ status: 422, description: 'Inventario incompleto: se devuelven los pendientes por contexto' }])
    submit(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: SubmitDto, @CurrentUser() user: AuthUser) {
        return this.inventoriesService.submit(unitId, dto.rowVersion, user);
    }
}
