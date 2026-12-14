import dayjs from 'dayjs';
import { Params } from 'nestjs-pino';

const transportOptions = {
    target: 'pino-pretty',
    options: {
        colorizeObjects: true,
        singleLine: true,
        messageKey: 'message',
    },
};

export const pinoOptions: Params = {
    pinoHttp: {
        transport: process.env.NODE_ENV !== 'production' ? transportOptions : undefined,
        messageKey: 'message',
        autoLogging: false,
        timestamp: () => `,"time":"${dayjs().format()}"`,
        // RN / Seguridad: nunca registrar secretos
        redact: ['req.headers.authorization', '*.password', '*.currentPassword', '*.newPassword', '*.passwordHash', '*.token'],
        serializers: {
            req: () => undefined,
            res: () => undefined,
        },
    },
};
