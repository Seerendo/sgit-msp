import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';

@Injectable()
export class AuthService {
    constructor(private readonly ms: MsClientService) {}

    me(requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'GET_CURRENT_USER', {}, requestContext);
    }

    startSession(requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'CREATE_SESSION', {}, requestContext);
    }
}
