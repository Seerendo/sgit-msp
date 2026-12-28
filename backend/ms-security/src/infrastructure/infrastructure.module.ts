import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUDIT_LOG } from '../domain/interfaces/audit-log.interface';
import { IDENTITY_PROVIDER } from '../domain/interfaces/identity-provider.interface';
import { PROFILE_REPOSITORY } from '../domain/interfaces/profile.repository.interface';
import { USER_REPOSITORY } from '../domain/interfaces/user.repository.interface';
import { ORMProfile } from './dal/entities/profile.entity';
import { ORMProfilePermission } from './dal/entities/profile-permission.entity';
import { ORMUser } from './dal/entities/user.entity';
import { ORMUserUnit } from './dal/entities/user-unit.entity';
import { ProfileRepositoryImpl } from './dal/repositories/profile.repository';
import { UserRepositoryImpl } from './dal/repositories/user.repository';
import { KeycloakClient } from './keycloak/keycloak.client';
import { AuditClient } from './proxy/audit.client';
import { SecuritySeedService } from './seed/security-seed.service';

// Enlaza cada puerto del dominio con su adaptador. Global: la aplicación inyecta los puertos por token sin importar este módulo
@Global()
@Module({
    imports: [TypeOrmModule.forFeature([ORMUser, ORMUserUnit, ORMProfile, ORMProfilePermission])],
    providers: [
        { provide: USER_REPOSITORY, useClass: UserRepositoryImpl },
        { provide: PROFILE_REPOSITORY, useClass: ProfileRepositoryImpl },
        { provide: IDENTITY_PROVIDER, useClass: KeycloakClient },
        { provide: AUDIT_LOG, useClass: AuditClient },
        SecuritySeedService,
    ],
    exports: [USER_REPOSITORY, PROFILE_REPOSITORY, IDENTITY_PROVIDER, AUDIT_LOG],
})
export class InfrastructureModule {}
