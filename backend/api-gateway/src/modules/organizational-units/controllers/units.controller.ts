import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { AppModule, CREATE, EDIT, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { CreateUnitDto, SetContextConfigDto, UnitQueryDto, UpdateUnitDto } from '../dto/units.dto';
import { UnitsService } from '../services/units.service';

@ApiTags('Unidades organizacionales')
@ApiBearerAuth()
@Controller()
export class UnitsController {
    constructor(private readonly unitsService: UnitsService) {}

    /** ORG-01 */
    @Get('units')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    search(@Query() query: UnitQueryDto, @Ctx() requestContext: RequestContext) {
        return this.unitsService.search(query, requestContext);
    }

    @Get('units/roots')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    roots(@Ctx() requestContext: RequestContext) {
        return this.unitsService.children(null, requestContext);
    }

    @Get('units/:id')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    find(@Param('id', ParseUUIDPipe) id: string, @Ctx() requestContext: RequestContext) {
        return this.unitsService.find(id, requestContext);
    }

    @Get('units/:id/children')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    children(@Param('id', ParseUUIDPipe) id: string, @Ctx() requestContext: RequestContext) {
        return this.unitsService.children(id, requestContext);
    }

    @Get('units/:id/contexts')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, VIEW))
    contexts(@Param('id', ParseUUIDPipe) id: string, @Ctx() requestContext: RequestContext) {
        return this.unitsService.contextsForUnit(id, requestContext);
    }

    @Post('units')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, CREATE))
    create(@Body() dto: CreateUnitDto, @Ctx() requestContext: RequestContext) {
        return this.unitsService.create(dto, requestContext);
    }

    @Patch('units/:id')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ORG_UNITS, EDIT))
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUnitDto, @Ctx() requestContext: RequestContext) {
        return this.unitsService.update(id, dto, requestContext);
    }

    /** ADM-05 */
    @Get('admin/contexts-config')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    contextConfig(@Ctx() requestContext: RequestContext) {
        return this.unitsService.contextConfig(requestContext);
    }

    @Put('admin/contexts-config')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    setContextConfig(@Body() dto: SetContextConfigDto, @Ctx() requestContext: RequestContext) {
        return this.unitsService.setContextConfig(dto, requestContext);
    }
}
