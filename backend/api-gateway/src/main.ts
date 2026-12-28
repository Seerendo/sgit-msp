import fastifyCompress from '@fastify/compress';
import fastifyHelmet from '@fastify/helmet';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyUnderPressure from '@fastify/under-pressure';
import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { Logger as PinoLogger } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { AppModule } from './app.module';

// Cuerpo ampliado para la carga masiva (.xlsx en base64)
const BODY_LIMIT_BYTES = 15 * 1024 * 1024;
const DEFAULT_RATE_LIMIT_MAX = 300;
const REQUEST_ID = /^[\w-]{8,64}$/;

// Id de la solicitud: el x-request-id recibido si es válido o uno nuevo. Se fija en la cabecera para que pino-http
// registre el mismo id que Fastify (request.id), que viaja a los microservicios en cada mensaje TCP
function requestId(req: IncomingMessage): string {
    const received = req.headers['x-request-id'];
    const id = typeof received === 'string' && REQUEST_ID.test(received) ? received : randomUUID();
    req.headers['x-request-id'] = id;
    return id;
}

async function bootstrap(): Promise<void> {
    // Carga el .env antes de leer la configuración: forRoot es asíncrono en @nestjs/config 12
    await ConfigModule.forRoot({ envFilePath: '.env' });
    const config = new ConfigService();

    const app = await NestFactory.create<NestFastifyApplication>(
        AppModule,
        new FastifyAdapter({ trustProxy: true, bodyLimit: BODY_LIMIT_BYTES, genReqId: requestId }),
        { bufferLogs: true },
    );
    app.useLogger(app.get(PinoLogger));

    const host = config.get<string>('API_GATEWAY_IP', '0.0.0.0');
    const port = parseInt(config.getOrThrow<string>('API_GATEWAY_PORT'), 10);

    app.setGlobalPrefix(config.get<string>('PREFIX_API', 'sgit/api'));
    // Cada endpoint declara su versión con @Version: /sgit/api/v1/...
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalPipes(
        new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, transformOptions: { enableImplicitConversion: true } }),
    );

    await app.register(fastifyHelmet, { global: true, contentSecurityPolicy: false, crossOriginEmbedderPolicy: false });
    await app.register(fastifyCompress);
    // CORS solo en desarrollo (frontend en otro puerto). Con Docker el navegador entra por el proxy: mismo origen.
    // Orígenes separados por "|"; @fastify/cors solo permite GET/HEAD/POST por defecto y la API usa PUT y PATCH
    const corsOrigins = config.get<string>('APP_CORS', '');
    if (corsOrigins) {
        app.enableCors({
            origin: corsOrigins.split('|').map((origin) => origin.trim()),
            credentials: true,
            methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['authorization', 'content-type', 'accept', 'x-request-id'],
            exposedHeaders: ['content-disposition'],
        });
    }
    await app.register(fastifyUnderPressure, { maxEventLoopDelay: 1000, maxHeapUsedBytes: 1024 * 1024 * 1024 });
    await app.register(fastifyRateLimit, {
        max: parseInt(config.get<string>('RATE_LIMIT_MAX', String(DEFAULT_RATE_LIMIT_MAX)), 10),
        timeWindow: '1 minute',
        logLevel: 'warn',
        // Se lanza como error y lo formatea el filtro JSend (statusCode define el código HTTP)
        errorResponseBuilder: (_request, context) => ({
            statusCode: context.statusCode,
            message: `Demasiadas solicitudes; intente nuevamente en ${Math.ceil(context.ttl / 1000)} segundos`,
        }),
    });
    app.enableShutdownHooks();

    const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
            .setTitle('API - SGIT-MSP')
            .setDescription('Sistema de Gestión de Inventarios Tecnológicos del Ministerio de Salud Pública')
            .setVersion('1.0.0')
            .addBearerAuth()
            .build(),
    );
    app.use('/docs', apiReference({ content: document, withFastify: true }));

    await app.listen(port, host);
    Logger.log(`Api gateway escuchando en ${host}:${port} (docs: /docs)`, 'Gateway');
}

async function startWithRetry(maxRetries = 10, delayMs = 5000): Promise<void> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            await bootstrap();
            return;
        } catch (error) {
            // Con bufferLogs, un fallo antes de listen deja los logs retenidos: se vuelcan para que el error se vea
            Logger.flush();
            Logger.error(`Fallo en intento ${attempt}/${maxRetries}: ${(error as Error).message}`, 'Gateway');
            if (attempt === maxRetries) process.exit(1);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
    }
}

void startWithRetry();
