import type { Params } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

// En desarrollo, salida legible con pino-pretty (dependencia de desarrollo). En producción se emite JSON por stdout
const isProduction = process.env.NODE_ENV === 'production';

const prettyTransport = isProduction
    ? undefined
    : {
          target: require.resolve('pino-pretty'),
          options: { colorize: true, singleLine: true, messageKey: 'message', translateTime: 'yyyy-mm-dd HH:MM:ss.l', ignore: 'pid,hostname' },
      };

export const pinoOptions: Params = {
    pinoHttp: {
        transport: prettyTransport,
        level: 'info',
        messageKey: 'message',
        // Hora ISO sin depender de pino directamente (llega como dependencia transitiva de pino-http)
        timestamp: () => `,"time":"${new Date().toISOString()}"`,
        genReqId: (req: IncomingMessage) => (req.headers['x-request-id'] as string) || randomUUID(),
        redact: {
            paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'res.headers["set-cookie"]'],
            censor: '**REDACTED**',
        },
    },
};
