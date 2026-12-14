import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, AuthUser, CREATE, CurrentUser, EDIT, perm, RequirePermissions, VIEW } from 'lib/shared';

import { CreateUserDto, SetProfilePermissionsDto, SetUserUnitsDto, UpdateUserDto, UserQueryDto } from '../dto/users.dto';
import { UsersService } from '../services/users.service';

@ApiTags('Administración - Usuarios y permisos')
@ApiBearerAuth()
@Controller('admin')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    /** ADM-01 */
    @Get('users')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    paginate(@Query() query: UserQueryDto, @CurrentUser() user: AuthUser) {
        return this.usersService.paginate(query, user);
    }

    @Get('users/:id')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    find(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
        return this.usersService.find(id, user);
    }

    @Post('users')
    @RequirePermissions(perm(AppModule.ADMIN, CREATE))
    create(@Body() dto: CreateUserDto, @CurrentUser() user: AuthUser) {
        return this.usersService.create(dto, user);
    }

    @Patch('users/:id')
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto, @CurrentUser() user: AuthUser) {
        return this.usersService.update(id, dto, user);
    }

    /** ADM-03 */
    @Get('users/:id/units')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    getUnits(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
        return this.usersService.getUnits(id, user);
    }

    @Put('users/:id/units')
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    setUnits(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetUserUnitsDto, @CurrentUser() user: AuthUser) {
        return this.usersService.setUnits(id, dto, user);
    }

    /** ADM-02 */
    @Get('profiles')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    profiles(@CurrentUser() user: AuthUser) {
        return this.usersService.profiles(user);
    }

    @Get('permissions')
    @RequirePermissions(perm(AppModule.ADMIN, VIEW))
    permissions(@CurrentUser() user: AuthUser) {
        return this.usersService.permissionsCatalog(user);
    }

    @Put('profiles/:id/permissions')
    @RequirePermissions(perm(AppModule.ADMIN, EDIT))
    setPermissions(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetProfilePermissionsDto, @CurrentUser() user: AuthUser) {
        return this.usersService.setPermissions(id, dto, user);
    }
}
