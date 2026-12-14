import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuditClientModule } from 'lib/modules/audit';

import { ProfileORM, ProfilePermissionORM, UserORM, UserUnitORM } from './dbal/entities';
import { UserORMRepository } from './dbal/repository/user.repository';
import { KeycloakAdminService } from './keycloak/keycloak-admin.service';

@Module({
    imports: [TypeOrmModule.forFeature([UserORM, ProfileORM, ProfilePermissionORM, UserUnitORM]), AuditClientModule],
    providers: [UserORMRepository, KeycloakAdminService],
    exports: [TypeOrmModule, UserORMRepository, KeycloakAdminService, AuditClientModule],
})
export class InfrastructureModule {}
