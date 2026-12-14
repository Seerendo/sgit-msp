import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { SecurityPattern } from 'lib/modules/proxy';
import { BasePayload } from 'lib/shared';

import { IIdentityClaims } from '../../domain/interfaces/security.interface';
import { AuthService } from '../services/auth.service';

@Controller()
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @MessagePattern(SecurityPattern.SEC_RESOLVE_IDENTITY)
    resolveIdentity(@Payload() payload: BasePayload<IIdentityClaims>) {
        return this.authService.resolveIdentity(payload.data);
    }

    @MessagePattern(SecurityPattern.SEC_SESSION_START)
    startSession(@Payload() payload: BasePayload) {
        return this.authService.startSession(payload.user);
    }

    @MessagePattern(SecurityPattern.SEC_GET_PROFILE_ME)
    me(@Payload() payload: BasePayload) {
        return this.authService.me(payload.user.sub);
    }
}
