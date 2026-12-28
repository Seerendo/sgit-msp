import { RequestMethod } from '@nestjs/common';
import type { Params } from 'nestjs-pino';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { maskUrl } from './mask';

// En desarrollo, salida legible con pino-pretty (dependencia de desarrollo). En producción se emite JSON por stdout
const isProduction = process.env.NODE_ENV === 'production';

const prettyTransport = isProduction
    ? undefined
    : {
          target: require.resolve('pino-pretty'),
          options: { colorize: true, singleLine: true, messageKey: 'message', translateTime: 'yyyy-mm-dd HH:MM:ss.l', ignore: 'pid,hostname' },
      };

export const pinoOptions: Params = {
    // Todas las rutas con la sintaxis de path-to-regexp v8
    forRoutes: [{ path: '{*path}', method: RequestMethod.ALL }],
    pinoHttp: {
        transport: prettyTransport,
        level: 'info',
        messageKey: 'message',
        // Hora ISO sin depender de pino directamente (llega como dependencia transitiva de pino-http)
        timestamp: () => `,"time":"${new Date().toISOString()}"`,
        // Fastify ya fijó x-request-id (ver main.ts): el mismo id en Fastify, en los logs y en los mensajes TCP
        genReqId: (req: IncomingMessage) => req.headers['x-request-id'] as string,
        autoLogging: true,
        redact: {
            paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'res.headers["set-cookie"]'],
            censor: '**REDACTED**',
        },
        serializers: {
            // La URL puede llevar datos personales en el query string
            req: (req: IncomingMessage & { id?: string }) => ({ id: req.id, method: req.method, url: maskUrl(req.url) }),
            res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
        },
        customLogLevel: (_req: IncomingMessage, res: ServerResponse, error?: Error) => {
            if (res.statusCode >= 500 || error) return 'error';
            if (res.statusCode >= 400) return 'warn';
            return 'info';
        },
    },
};
