import { Controller, Get, HttpCode, Post, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';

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
    @Version('1')
    @SwaggerResponses()
    @ApiOperation({ summary: 'Usuario SGIT de la sesión: perfil, permisos y unidades asignadas' })
    me(@Ctx() requestContext: RequestContext) {
        return this.authService.me(requestContext);
    }

    @Post('session')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @ApiOperation({ summary: 'Registra el ingreso al sistema tras autenticarse en Keycloak (auditoría y último ingreso)' })
    startSession(@Ctx() requestContext: RequestContext) {
        return this.authService.startSession(requestContext);
    }
}
