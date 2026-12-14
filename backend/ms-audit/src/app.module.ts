import { LoggerModule } from 'nestjs-pino';

import { pinoOptions } from 'lib/config';
import { RpcAllExceptionsFilter } from 'lib/shared/middlewares';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ApplicationModule } from './application/application.module';
import { dataSourceConfig } from './infrastructure/config/datasource.config';
import { InfrastructureModule } from './infrastructure/infrastructure.module';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
        LoggerModule.forRoot(pinoOptions),
        TypeOrmModule.forRootAsync({ useFactory: dataSourceConfig }),
        InfrastructureModule,
        ApplicationModule,
    ],
    providers: [{ provide: APP_FILTER, useClass: RpcAllExceptionsFilter }],
})
export class AppModule {}
