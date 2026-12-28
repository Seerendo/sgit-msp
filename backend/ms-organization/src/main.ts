import { Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import type { MicroserviceOptions } from '@nestjs/microservices';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';

const SERVICE = 'ms-organization';

async function bootstrap(): Promise<void> {
    // Carga el .env antes de leer la dirección TCP: forRoot es asíncrono en @nestjs/config 12
    await ConfigModule.forRoot({ envFilePath: '.env' });
    const config = new ConfigService();
    const host = config.getOrThrow<string>('MS_ORGANIZATION_HOST');
    const port = parseInt(config.getOrThrow<string>('MS_ORGANIZATION_PORT'), 10);

    const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
        transport: Transport.TCP,
        options: { host, port },
        bufferLogs: true,
    });
    app.useLogger(app.get(PinoLogger));
    app.enableShutdownHooks();

    await app.listen();
    Logger.log(`Microservicio ${SERVICE} escuchando TCP en ${host}:${port}`, 'Microservice');
}

async function startWithRetry(maxRetries = 10, delayMs = 5000): Promise<void> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            Logger.log(`Intento ${attempt}/${maxRetries} de iniciar el microservicio...`);
            await bootstrap();
            return;
        } catch (error) {
            // Con bufferLogs, un fallo antes de listen deja los logs retenidos: se vuelcan para que el error se vea
            Logger.flush();
            Logger.error(`Fallo en intento ${attempt}: ${(error as Error).message}`);
            if (attempt === maxRetries) {
                Logger.error('Se agotaron los reintentos. Saliendo.');
                process.exit(1);
            }
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
    }
}

void startWithRetry().then(() => Logger.log(`Microservicio ${SERVICE} iniciado correctamente`));
