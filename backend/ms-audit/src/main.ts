import { Logger as LoggerPino } from 'nestjs-pino';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions } from '@nestjs/microservices';

import { clientConfigAudit } from './infrastructure/config/client-proxy.config';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, { ...clientConfigAudit, bufferLogs: true });
    app.useLogger(app.get(LoggerPino));
    app.enableShutdownHooks();

    const { host, port } = clientConfigAudit.options;
    await app.listen().then(() => Logger.log(`Microservicio ms-audit escuchando en ${host}:${port} [TCP]`, 'Audit'));
}

bootstrap();
