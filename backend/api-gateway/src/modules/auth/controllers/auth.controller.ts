import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AuthUser, CurrentUser } from 'lib/shared';

import { AuthService } from '../services/auth.service';

/**
 * El inicio de sesión, la recuperación y el cambio de contraseña (SEG-01/02/03) los atiende Keycloak
 * (realm "sgit", cliente "sgit-web" con PKCE). Estos endpoints reciben su access token.
 */
@ApiTags('Seguridad')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Get('me')
    @ApiOperation({ summary: 'Usuario SGIT de la sesión: perfil, permisos y unidades asignadas' })
    me(@CurrentUser() user: AuthUser) {
        return this.authService.me(user);
    }

    @Post('session')
    @HttpCode(200)
    @ApiOperation({ summary: 'Registra el ingreso al sistema tras autenticarse en Keycloak (auditoría y último ingreso)' })
    startSession(@CurrentUser() user: AuthUser) {
        return this.authService.startSession(user);
    }
}
