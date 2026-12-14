import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CurrentUser, EDIT, perm, RequirePermissions, VIEW } from 'lib/shared';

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
    catalogs(@CurrentUser() user: AuthUser) {
        return this.catalogsService.catalogs(user);
    }

    @Get('requests')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    requests(@Query() query: RequestQueryDto, @CurrentUser() user: AuthUser) {
        return this.catalogsService.requests(query, user);
    }

    @Post('requests')
    createRequest(@Body() dto: CreateCatalogRequestDto, @CurrentUser() user: AuthUser) {
        return this.catalogsService.createRequest(dto, user);
    }

    @Patch('requests/:id')
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    resolve(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveRequestDto, @CurrentUser() user: AuthUser) {
        return this.catalogsService.resolve(id, dto, user);
    }

    @Get(':code/items')
    items(@Param('code') code: string, @Query() query: ItemQueryDto, @CurrentUser() user: AuthUser) {
        return this.catalogsService.items(code, query, user);
    }

    @Post(':code/items')
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    createItem(@Param('code') code: string, @Body() dto: CreateItemDto, @CurrentUser() user: AuthUser) {
        return this.catalogsService.createItem(code, dto, user);
    }

    @Patch('items/:id')
    @RequirePermissions(perm(AppModule.INVENTORY, EDIT))
    updateItem(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateItemDto, @CurrentUser() user: AuthUser) {
        return this.catalogsService.updateItem(id, dto, user);
    }
}
