import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { AppModule, EDIT, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { CreateCatalogRequestDto, CreateItemDto, ItemQueryDto, RequestQueryDto, ResolveRequestDto, UpdateItemDto } from '../dto/catalogs.dto';
import { CatalogsService } from '../services/catalogs.service';

/**
 * ADM-04. Lectura: cualquier usuario autenticado (formularios). Escritura: ms-catalog aplica RN-12
 * (institucionales solo administrador; tecnológicos con permiso de edición de inventario).
 */
@ApiTags('Catálogos')
@ApiBearerAuth()
@Controller('catalogs')
export class CatalogsController {
    constructor(private readonly catalogsService: CatalogsService) {}

    @Get()
    @Version('1')
    @SwaggerResponses()
    catalogs(@Ctx() requestContext: RequestContext) {
        return this.catalogsService.catalogs(requestContext);
    }

    @Get('requests')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    requests(@Query() query: RequestQueryDto, @Ctx() requestContext: RequestContext) {
        return this.catalogsService.requests(query, requestContext);
    }

    @Post('requests')
    @Version('1')
    @SwaggerResponses()
    createRequest(@Body() dto: CreateCatalogRequestDto, @Ctx() requestContext: RequestContext) {
        return this.catalogsService.createRequest(dto, requestContext);
    }

    @Patch('requests/:id')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    resolve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveRequestDto, @Ctx() requestContext: RequestContext) {
        return this.catalogsService.resolve(id, dto, requestContext);
    }

    @Get(':code/items')
    @Version('1')
    @SwaggerResponses()
    items(@Param('code') code: string, @Query() query: ItemQueryDto, @Ctx() requestContext: RequestContext) {
        return this.catalogsService.items(code, query, requestContext);
    }

    @Post(':code/items')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    createItem(@Param('code') code: string, @Body() dto: CreateItemDto, @Ctx() requestContext: RequestContext) {
        return this.catalogsService.createItem(code, dto, requestContext);
    }

    @Patch('items/:id')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    updateItem(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateItemDto, @Ctx() requestContext: RequestContext) {
        return this.catalogsService.updateItem(id, dto, requestContext);
    }
}
