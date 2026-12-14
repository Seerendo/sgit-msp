import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuditClientModule } from 'lib/modules/audit';
import { ProxyModule } from 'lib/modules/proxy';

import * as entities from './dbal/entities';
import { CatalogProxy } from './proxies/catalog.proxy';
import { OrganizationProxy } from './proxies/organization.proxy';

const ORM = Object.values(entities).filter((e) => typeof e === 'function');

@Module({
    imports: [TypeOrmModule.forFeature(ORM as any[]), ProxyModule, AuditClientModule],
    providers: [CatalogProxy, OrganizationProxy],
    exports: [TypeOrmModule, CatalogProxy, OrganizationProxy, AuditClientModule],
})
export class InfrastructureModule {}
