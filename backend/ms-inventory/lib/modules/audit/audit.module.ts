import { Global, Module } from '@nestjs/common';

import { ProxyModule } from '../proxy';
import { AuditEmitterService } from './audit-emitter.service';

@Global()
@Module({
    imports: [ProxyModule],
    providers: [AuditEmitterService],
    exports: [AuditEmitterService],
})
export class AuditClientModule {}
