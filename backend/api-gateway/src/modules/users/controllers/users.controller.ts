import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { AppModule, CREATE, EDIT, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { CreateUserDto, SetProfilePermissionsDto, SetUserUnitsDto, UpdateUserDto, UserQueryDto } from '../dto/users.dto';
import { UsersService } from '../services/users.service';

@ApiTags('Administración - Usuarios y permisos')
@ApiBearerAuth()
@Controller('admin')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    /** ADM-01 */
    @Get('users')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    paginate(@Query() query: UserQueryDto, @Ctx() requestContext: RequestContext) {
        return this.usersService.paginate(query, requestContext);
    }

    @Get('users/:id')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    find(@Param('id', ParseUUIDPipe) id: string, @Ctx() requestContext: RequestContext) {
        return this.usersService.find(id, requestContext);
    }

    @Post('users')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, CREATE))
    create(@Body() dto: CreateUserDto, @Ctx() requestContext: RequestContext) {
        return this.usersService.create(dto, requestContext);
    }

    @Patch('users/:id')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto, @Ctx() requestContext: RequestContext) {
        return this.usersService.update(id, dto, requestContext);
    }

    /** ADM-03 */
    @Get('users/:id/units')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    getUnits(@Param('id', ParseUUIDPipe) id: string, @Ctx() requestContext: RequestContext) {
        return this.usersService.getUnits(id, requestContext);
    }

    @Put('users/:id/units')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    setUnits(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetUserUnitsDto, @Ctx() requestContext: RequestContext) {
        return this.usersService.setUnits(id, dto, requestContext);
    }

    /** ADM-02 */
    @Get('profiles')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    profiles(@Ctx() requestContext: RequestContext) {
        return this.usersService.profiles(requestContext);
    }

    @Get('permissions')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    permissions(@Ctx() requestContext: RequestContext) {
        return this.usersService.permissionsCatalog(requestContext);
    }

    @Put('profiles/:id/permissions')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    setPermissions(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetProfilePermissionsDto, @Ctx() requestContext: RequestContext) {
        return this.usersService.setPermissions(id, dto, requestContext);
    }
}
