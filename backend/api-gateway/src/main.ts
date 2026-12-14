import { Logger as LoggerPino } from 'nestjs-pino';

import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';

async function bootstrap() {
    // bodyLimit ampliado para carga masiva (.xlsx en base64)
    const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter({ trustProxy: true, bodyLimit: 15 * 1024 * 1024 }), {
        bufferLogs: true,
    });
    const config = app.get(ConfigService);

    app.setGlobalPrefix(config.get<string>('PREFIX_API') || 'sgit/api');
    app.useLogger(app.get(LoggerPino));
    app.enableShutdownHooks();

    app.useGlobalPipes(
        new ValidationPipe({
            transform: true,
            whitelist: true,
            forbidNonWhitelisted: true,
            transformOptions: { enableImplicitConversion: true },
        }),
    );

    const options = new DocumentBuilder()
        .setTitle('API - SGIT-MSP')
        .setDescription('Sistema de Gestión de Inventarios Tecnológicos del Ministerio de Salud Pública')
        .setVersion('0.1.0')
        .addBearerAuth()
        .build();
    const document = SwaggerModule.createDocument(app, options);
    SwaggerModule.setup('docs', app, document, {
        explorer: true,
        swaggerOptions: { filter: true, showRequestDuration: true, persistAuthorization: true },
    });

    const whiteList = (config.get<string>('APP_CORS') || 'http://localhost:3000').split('|').map((o) => o.trim());
    // @fastify/cors solo permite GET/HEAD/POST por defecto: la API usa PUT y PATCH (borradores, catálogos, usuarios)
    app.enableCors({
        origin: whiteList,
        credentials: true,
        methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['authorization', 'content-type', 'accept'],
        exposedHeaders: ['content-disposition'],
    });

    const PORT = parseInt(config.get<string>('API_GATEWAY_PORT') || '3000', 10);
    const IP = config.get<string>('API_GATEWAY_IP') || '0.0.0.0';
    await app.listen(PORT, IP).then(() => Logger.log(`Api gateway escuchando en http://${IP}:${PORT} (docs: /docs)`, 'Gateway'));
}

bootstrap();
