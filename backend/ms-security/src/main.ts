import { Logger as LoggerPino } from 'nestjs-pino';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions } from '@nestjs/microservices';

import { clientConfigSecurity } from './infrastructure/config/client-proxy.config';
import { AppModule } from './app.module';

async function bootstrap() {
    const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, { ...clientConfigSecurity, bufferLogs: true });
    app.useLogger(app.get(LoggerPino));
    app.enableShutdownHooks();

    const { host, port } = clientConfigSecurity.options;
    await app.listen().then(() => Logger.log(`Microservicio ms-security escuchando en ${host}:${port} [TCP]`, 'Security'));
}

bootstrap();
