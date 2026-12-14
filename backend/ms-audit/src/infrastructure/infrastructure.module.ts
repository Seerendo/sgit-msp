import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuditEventORM } from './dbal/entities/audit-event.orm';

@Module({
    imports: [TypeOrmModule.forFeature([AuditEventORM])],
    exports: [TypeOrmModule],
})
export class InfrastructureModule {}
