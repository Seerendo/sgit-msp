import { Logger as LoggerPino } from 'nestjs-pino';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions } from '@nestjs/microservices';

import { clientConfigCatalog } from './infrastructure/config/client-proxy.config';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, { ...clientConfigCatalog, bufferLogs: true });
    app.useLogger(app.get(LoggerPino));
    app.enableShutdownHooks();

    const { host, port } = clientConfigCatalog.options;
    await app.listen().then(() => Logger.log(`Microservicio ms-catalog escuchando en ${host}:${port} [TCP]`, 'Catalog'));
}

bootstrap();
