import { Module } from '@nestjs/common';

import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { AuditController } from './controllers/audit.controller';
import { AuditService } from './services/audit.service';

@Module({
    imports: [InfrastructureModule],
    controllers: [AuditController],
    providers: [AuditService],
})
export class ApplicationModule {}
