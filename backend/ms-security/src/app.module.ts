import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { pinoOptions } from 'lib/logging/pino.logging';
import { MicroserviceLoggingInterceptor } from 'lib/logging/logging.interceptor';
import { ApplicationModule } from './application/application.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { dataSourceConfig } from './infrastructure/config/datasource.config';

@Module({
    imports: [
        LoggerModule.forRoot(pinoOptions),
        ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
        TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory: dataSourceConfig }),
        InfrastructureModule,
        ApplicationModule,
    ],
    providers: [{ provide: APP_INTERCEPTOR, useClass: MicroserviceLoggingInterceptor }],
})
export class AppModule {}
