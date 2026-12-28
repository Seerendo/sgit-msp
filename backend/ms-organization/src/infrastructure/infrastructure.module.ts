import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUDIT_LOG } from '../domain/interfaces/audit-log.interface';
import { CONTEXT_CONFIG_REPOSITORY } from '../domain/interfaces/context-config.repository.interface';
import { ORG_UNIT_REPOSITORY } from '../domain/interfaces/org-unit.repository.interface';
import { ORMContextConfig } from './dal/entities/context-config.entity';
import { ORMOrgUnit } from './dal/entities/org-unit.entity';
import { ContextConfigRepositoryImpl } from './dal/repositories/context-config.repository';
import { OrgUnitRepositoryImpl } from './dal/repositories/org-unit.repository';
import { AuditClient } from './proxy/audit.client';
import { OrgSeedService } from './seed/org-seed.service';

// Enlaza cada puerto del dominio con su adaptador. Global: la aplicación inyecta los puertos por token sin importar este módulo
@Global()
@Module({
    imports: [TypeOrmModule.forFeature([ORMOrgUnit, ORMContextConfig])],
    providers: [
        { provide: ORG_UNIT_REPOSITORY, useClass: OrgUnitRepositoryImpl },
        { provide: CONTEXT_CONFIG_REPOSITORY, useClass: ContextConfigRepositoryImpl },
        { provide: AUDIT_LOG, useClass: AuditClient },
        OrgSeedService,
    ],
    exports: [ORG_UNIT_REPOSITORY, CONTEXT_CONFIG_REPOSITORY, AUDIT_LOG],
})
export class InfrastructureModule {}
