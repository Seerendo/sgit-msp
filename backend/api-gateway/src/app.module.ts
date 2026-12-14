import { LoggerModule } from 'nestjs-pino';

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';

import { pinoOptions } from 'lib/config';
import { ProxyModule } from 'lib/modules/proxy';

import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { BulkImportModule } from './modules/bulk-import/bulk-import.module';
import { CatalogsModule } from './modules/catalogs/catalogs.module';
import { CommonModule } from './modules/common/common.module';
import { KeycloakAuthGuard } from './modules/common/guards/keycloak-auth.guard';
import { PermissionsGuard } from './modules/common/guards/permissions.guard';
import { LoggingGlobalFilter } from './modules/common/middlewares/logging-global.filter';
import { LoggingGlobalInterceptor } from './modules/common/middlewares/logging-global.interceptor';
import { InventoriesModule } from './modules/inventories/inventories.module';
import { OrganizationalUnitsModule } from './modules/organizational-units/organizational-units.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { TransfersModule } from './modules/transfers/transfers.module';
import { UsersModule } from './modules/users/users.module';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
        LoggerModule.forRoot(pinoOptions),
        ProxyModule,
        CommonModule,
        AuthModule,
        UsersModule,
        OrganizationalUnitsModule,
        CatalogsModule,
        InventoriesModule,
        ReviewsModule,
        TransfersModule,
        BulkImportModule,
        ReportsModule,
        AuditModule,
    ],
    providers: [
        { provide: APP_GUARD, useClass: KeycloakAuthGuard },
        { provide: APP_GUARD, useClass: PermissionsGuard },
        { provide: APP_FILTER, useClass: LoggingGlobalFilter },
        { provide: APP_INTERCEPTOR, useClass: LoggingGlobalInterceptor },
    ],
})
export class AppModule {}
