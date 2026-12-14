import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuditClientModule } from 'lib/modules/audit';

import { CatalogItemORM, CatalogORM, CatalogRequestORM } from './dbal/entities';

@Module({
    imports: [TypeOrmModule.forFeature([CatalogORM, CatalogItemORM, CatalogRequestORM]), AuditClientModule],
    exports: [TypeOrmModule, AuditClientModule],
})
export class InfrastructureModule {}
