import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';

import { JSend, StatusEnum } from 'lib/shared';

export class HandlerCustomResponses {
    private readonly httpStatus: number;

    constructor(private readonly obj: { request: FastifyRequest; response: FastifyReply; exception: HttpException }) {
        this.httpStatus = obj.exception.getStatus() || 500;
    }

    handlerErrorResponses(): JSend {
        const res = this.obj.exception.getResponse() as any;
        const message = res?.message ?? res;
        const details = res?.details;
        this.log(message);

        // Errores de class-validator: message es un arreglo
        if (Array.isArray(message) && this.httpStatus === HttpStatus.BAD_REQUEST && !details) {
            return { status: StatusEnum.FAIL, message: 'Datos de entrada inválidos', code: HttpStatus.BAD_REQUEST, data: message };
        }
        const text = Array.isArray(message) ? message.join('; ') : String(message ?? 'Error desconocido');
        if (this.httpStatus >= 500) {
            return {
                status: StatusEnum.ERROR,
                message: process.env.NODE_ENV === 'production' ? 'Error interno del servidor' : text,
                code: this.httpStatus,
            };
        }
        return { status: StatusEnum.FAIL, message: text, code: this.httpStatus, data: details };
    }

    handlerCustomStatus() {
        return this.httpStatus > 1000 ? HttpStatus.UNPROCESSABLE_ENTITY : this.httpStatus;
    }

    private log(message: any) {
        const { request } = this.obj;
        const dataLog = {
            request: { id: request.id, method: request.method, url: request.url, user: (request as any).user?.username ?? 'anónimo' },
            status: this.httpStatus,
            message,
        };
        if (this.httpStatus >= 500) Logger.error(dataLog);
        else Logger.warn(dataLog);
    }
}
