import { Injectable } from '@nestjs/common';

import { SecurityPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';

@Injectable()
export class AuthService {
    constructor(private readonly ms: MsClientService) {}

    me(user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_GET_PROFILE_ME, {}, user);
    }

    startSession(user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_SESSION_START, {}, user);
    }
}
