import { Module } from '@nestjs/common';
import { AuditController } from './controllers/audit.controller';
import { AuditEventService } from './services/audit-event.service';

@Module({
    controllers: [AuditController],
    providers: [AuditEventService],
})
export class ApplicationModule {}
