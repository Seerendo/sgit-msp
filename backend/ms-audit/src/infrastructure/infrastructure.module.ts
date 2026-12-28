import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUDIT_EVENT_REPOSITORY } from '../domain/interfaces/audit-event.repository.interface';
import { ORMAuditEvent } from './dal/entities/audit-event.entity';
import { AuditEventRepositoryImpl } from './dal/repositories/audit-event.repository';

// Enlaza cada puerto del dominio con su adaptador. Global: la aplicación inyecta los puertos por token sin importar este módulo
@Global()
@Module({
    imports: [TypeOrmModule.forFeature([ORMAuditEvent])],
    providers: [{ provide: AUDIT_EVENT_REPOSITORY, useClass: AuditEventRepositoryImpl }],
    exports: [AUDIT_EVENT_REPOSITORY],
})
export class InfrastructureModule {}
