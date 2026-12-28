import { Body, Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Post, Put, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { InventoryContext } from 'lib/shared/constants/inventory-contexts';
import { AppModule, CREATE, EDIT, SUBMIT, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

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
    @Version('1')
    @SwaggerResponses()
    contexts(@Ctx() requestContext: RequestContext) {
        return this.inventoriesService.contexts(requestContext);
    }

    /** INI-01 */
    @Get('dashboard')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.DASHBOARD, VIEW))
    dashboard(@Query() query: DashboardQueryDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.dashboard(query.unitId, requestContext);
    }

    @Get('versions/:versionId')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    versionDetail(@Param('versionId', ParseUUIDPipe) versionId: string, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.versionDetail(versionId, requestContext);
    }

    /** HIS-01 "Comparar": diferencias de la versión :versionId a la versión :otherId (misma unidad). */
    @Get('versions/:versionId/compare/:otherId')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    compareVersions(
        @Param('versionId', ParseUUIDPipe) versionId: string,
        @Param('otherId', ParseUUIDPipe) otherId: string,
        @Ctx() requestContext: RequestContext,
    ) {
        return this.inventoriesService.compareVersions(versionId, otherId, requestContext);
    }

    /** INV-00 */
    @Get(':unitId')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    summary(@Param('unitId', ParseUUIDPipe) unitId: string, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.summary(unitId, requestContext);
    }

    @Post(':unitId/draft')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    openDraft(@Param('unitId', ParseUUIDPipe) unitId: string, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.openDraft(unitId, requestContext);
    }

    @Get(':unitId/versions')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    versions(@Param('unitId', ParseUUIDPipe) unitId: string, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.versions(unitId, requestContext);
    }

    /** INV-01/02/05/06 (preguntas) */
    @Get(':unitId/contexts/:context/evaluation')
    @Version('1')
    @SwaggerResponses()
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    evaluation(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('context', ContextPipe) context: InventoryContext,
        @Query() query: VersionQueryDto,
        @Ctx() requestContext: RequestContext,
    ) {
        return this.inventoriesService.evaluation(unitId, context, query.version ?? 'draft', requestContext);
    }

    @Put(':unitId/contexts/:context/evaluation')
    @Version('1')
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    @SwaggerResponses([{ status: 409, description: 'Conflicto de concurrencia (RN-14)' }])
    saveEvaluation(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('context', ContextPipe) context: InventoryContext,
        @Body() dto: SaveEvaluationDto,
        @Ctx() requestContext: RequestContext,
    ) {
        return this.inventoriesService.saveEvaluation(unitId, context, dto, requestContext);
    }

    /** Registros del contexto (equipos, agregados LAN o enlaces) */
    @Get(':unitId/contexts/:context/items')
    @Version('1')
    @SwaggerResponses()
    @ApiParam({ name: 'context', enum: InventoryContext })
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    items(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('context', ContextPipe) context: InventoryContext,
        @Query() query: VersionQueryDto,
        @Ctx() requestContext: RequestContext,
    ) {
        return this.inventoriesService.items(unitId, context, query.version ?? 'draft', requestContext);
    }

    @Get(':unitId/equipment/search')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, VIEW))
    searchEquipment(@Param('unitId', ParseUUIDPipe) unitId: string, @Query() query: EquipmentSearchDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.searchEquipment(unitId, query.code, requestContext);
    }

    /** INV-03/04/06/07 individual */
    @Post(':unitId/equipment')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, CREATE))
    createEquipment(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: CreateEquipmentDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.createEquipment(unitId, dto, requestContext);
    }

    /** INV-09 agrupado */
    @Post(':unitId/equipment/grouped')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, CREATE))
    createGrouped(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: CreateGroupedEquipmentDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.createGrouped(unitId, dto, requestContext);
    }

    @Patch(':unitId/equipment/:recordId')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    updateEquipment(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('recordId', ParseUUIDPipe) recordId: string,
        @Body() dto: UpdateEquipmentDto,
        @Ctx() requestContext: RequestContext,
    ) {
        return this.inventoriesService.updateEquipment(unitId, recordId, dto, requestContext);
    }

    /** INV-05 agregados */
    @Put(':unitId/lan')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    saveLan(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: SaveLanDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.saveLan(unitId, dto, requestContext);
    }

    /** INV-08 */
    @Post(':unitId/internet-links')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, CREATE))
    createLink(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: SaveInternetLinkDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.saveLink(unitId, undefined, dto, requestContext);
    }

    @Patch(':unitId/internet-links/:linkId')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    updateLink(
        @Param('unitId', ParseUUIDPipe) unitId: string,
        @Param('linkId', ParseUUIDPipe) linkId: string,
        @Body() dto: SaveInternetLinkDto,
        @Ctx() requestContext: RequestContext,
    ) {
        return this.inventoriesService.saveLink(unitId, linkId, dto, requestContext);
    }

    /** INV-00: enviar a revisión */
    @Post(':unitId/submit')
    @Version('1')
    @RequirePermissions(perm(AppModule.INVENTORY, SUBMIT))
    @SwaggerResponses([{ status: 422, description: 'Inventario incompleto: se devuelven los pendientes por contexto' }])
    submit(@Param('unitId', ParseUUIDPipe) unitId: string, @Body() dto: SubmitDto, @Ctx() requestContext: RequestContext) {
        return this.inventoriesService.submit(unitId, dto.rowVersion, requestContext);
    }
}
