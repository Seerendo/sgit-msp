import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUDIT_LOG } from '../domain/interfaces/audit-log.interface';
import { CATALOG_REPOSITORY } from '../domain/interfaces/catalog.repository.interface';
import { CATALOG_REQUEST_REPOSITORY } from '../domain/interfaces/catalog-request.repository.interface';
import { ORMCatalog } from './dal/entities/catalog.entity';
import { ORMCatalogItem } from './dal/entities/catalog-item.entity';
import { ORMCatalogRequest } from './dal/entities/catalog-request.entity';
import { CatalogRepositoryImpl } from './dal/repositories/catalog.repository';
import { CatalogRequestRepositoryImpl } from './dal/repositories/catalog-request.repository';
import { AuditClient } from './proxy/audit.client';

// Enlaza cada puerto del dominio con su adaptador. Global: la aplicación inyecta los puertos por token sin importar este módulo
@Global()
@Module({
    imports: [TypeOrmModule.forFeature([ORMCatalog, ORMCatalogItem, ORMCatalogRequest])],
    providers: [
        { provide: CATALOG_REPOSITORY, useClass: CatalogRepositoryImpl },
        { provide: CATALOG_REQUEST_REPOSITORY, useClass: CatalogRequestRepositoryImpl },
        { provide: AUDIT_LOG, useClass: AuditClient },
    ],
    exports: [CATALOG_REPOSITORY, CATALOG_REQUEST_REPOSITORY, AUDIT_LOG],
})
export class InfrastructureModule {}
