import { Global, Module } from '@nestjs/common';

import { ClientProxyService } from './client-proxy.service';

@Global()
@Module({
    providers: [ClientProxyService],
    exports: [ClientProxyService],
})
export class ProxyModule {}
