import { Logger as LoggerPino } from 'nestjs-pino';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions } from '@nestjs/microservices';

import { clientConfigOrganization } from './infrastructure/config/client-proxy.config';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, { ...clientConfigOrganization, bufferLogs: true });
    app.useLogger(app.get(LoggerPino));
    app.enableShutdownHooks();

    const { host, port } = clientConfigOrganization.options;
    await app.listen().then(() => Logger.log(`Microservicio ms-organization escuchando en ${host}:${port} [TCP]`, 'Organization'));
}

bootstrap();
