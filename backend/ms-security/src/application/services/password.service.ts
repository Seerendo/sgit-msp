import { Injectable } from '@nestjs/common';

import { RpcBadRequestException } from 'lib/shared/errors';

import { isStrongPassword } from '../../domain/models/password-policy';
import { SecurityErrors } from '../../infrastructure/errors/error-message.enum';

/**
 * Validación previa de la contraseña temporal (mensaje claro antes de llamar a Keycloak).
 * La política vigente la aplica Keycloak (realm "sgit": passwordPolicy).
 */
@Injectable()
export class PasswordService {
    assertPolicy(password: string, username?: string) {
        const containsUser = !!username && (password ?? '').toLowerCase().includes(username.toLowerCase());
        if (!isStrongPassword(password) || containsUser) throw new RpcBadRequestException(SecurityErrors.PASSWORD_POLICY);
    }
}
