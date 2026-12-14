import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuditClientModule } from 'lib/modules/audit';

import { ContextConfigORM, OrgUnitORM } from './dbal/entities';

@Module({
    imports: [TypeOrmModule.forFeature([OrgUnitORM, ContextConfigORM]), AuditClientModule],
    exports: [TypeOrmModule, AuditClientModule],
})
export class InfrastructureModule {}
