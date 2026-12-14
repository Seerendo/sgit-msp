import { Global, Module } from '@nestjs/common';

import { HealthController } from './controllers/health.controller';
import { IdentityService } from './services/identity.service';
import { MsClientService } from './services/ms-client.service';

@Global()
@Module({
    controllers: [HealthController],
    providers: [MsClientService, IdentityService],
    exports: [MsClientService, IdentityService],
})
export class CommonModule {}
