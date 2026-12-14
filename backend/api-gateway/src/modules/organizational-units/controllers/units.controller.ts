import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CREATE, CurrentUser, EDIT, perm, RequirePermissions, VIEW } from 'lib/shared';

import { CreateUnitDto, SetContextConfigDto, UnitQueryDto, UpdateUnitDto } from '../dto/units.dto';
import { UnitsService } from '../services/units.service';

@ApiTags('Unidades organizacionales')
@ApiBearerAuth()
@Controller()
export class UnitsController {
    constructor(private readonly unitsService: UnitsService) {}

    /** ORG-01 */
    @Get('units')
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    search(@Query() query: UnitQueryDto, @CurrentUser() user: AuthUser) {
        return this.unitsService.search(query, user);
    }

    @Get('units/roots')
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    roots(@CurrentUser() user: AuthUser) {
        return this.unitsService.children(null, user);
    }

    @Get('units/:id')
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    find(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
        return this.unitsService.find(id, user);
    }

    @Get('units/:id/children')
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    children(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
        return this.unitsService.children(id, user);
    }

    @Get('units/:id/contexts')
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    contexts(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
        return this.unitsService.contextsForUnit(id, user);
    }

    @Post('units')
    @RequirePermissions(perm(AppModule.ORG_UNITS, CREATE))
    create(@Body() dto: CreateUnitDto, @CurrentUser() user: AuthUser) {
        return this.unitsService.create(dto, user);
    }

    @Patch('units/:id')
    @RequirePermissions(perm(AppModule.ORG_UNITS, EDIT))
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUnitDto, @CurrentUser() user: AuthUser) {
        return this.unitsService.update(id, dto, user);
    }

    /** ADM-05 */
    @Get('admin/contexts-config')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    contextConfig(@CurrentUser() user: AuthUser) {
        return this.unitsService.contextConfig(user);
    }

    @Put('admin/contexts-config')
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    setContextConfig(@Body() dto: SetContextConfigDto, @CurrentUser() user: AuthUser) {
        return this.unitsService.setContextConfig(dto, user);
    }
}
