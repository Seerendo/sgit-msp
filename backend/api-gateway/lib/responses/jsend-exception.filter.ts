import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { maskSensitive, maskUrl } from '../logging/mask';
import { StatusEnum } from './jsend.interface';
import type { JSend } from './jsend.interface';

// Errores de Fastify y sus plugins (límite de peticiones, cuerpo grande, JSON mal formado): traen su código en statusCode
interface FastifyLikeError {
    statusCode: number;
    message?: string;
}

const isFastifyError = (exception: unknown): exception is FastifyLikeError =>
    typeof (exception as FastifyLikeError)?.statusCode === 'number' &&
    (exception as FastifyLikeError).statusCode >= 400 &&
    (exception as FastifyLikeError).statusCode < 600;

/** Convierte toda excepción en JSend: 4xx → fail, 5xx → error, validación → fail 400 con la lista en data. */
@Catch()
export class JSendExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger('JSendExceptionFilter');

    catch(exception: unknown, host: ArgumentsHost): void {
        const context = host.switchToHttp();
        const request = context.getRequest<FastifyRequest>();
        const response = context.getResponse<FastifyReply>();
        const { httpStatus, body } = this.toJSend(exception);
        this.log(request, httpStatus, body, exception);
        void response.status(httpStatus >= 1000 ? HttpStatus.UNPROCESSABLE_ENTITY : httpStatus).send(body);
    }

    private toJSend(exception: unknown): { httpStatus: number; body: JSend } {
        if (exception instanceof HttpException) {
            const httpStatus = exception.getStatus() || HttpStatus.INTERNAL_SERVER_ERROR;
            return { httpStatus, body: this.fromHttpException(exception, httpStatus) };
        }
        if (isFastifyError(exception)) {
            const httpStatus = exception.statusCode;
            const status = httpStatus >= 500 ? StatusEnum.ERROR : StatusEnum.FAIL;
            return { httpStatus, body: { status, code: httpStatus, message: exception.message || 'Error en la solicitud' } };
        }
        return {
            httpStatus: HttpStatus.INTERNAL_SERVER_ERROR,
            body: { status: StatusEnum.ERROR, code: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Error desconocido' },
        };
    }

    private fromHttpException(exception: HttpException, httpStatus: number): JSend {
        const payload = exception.getResponse();
        const message: unknown = typeof payload === 'object' && payload !== null && 'message' in payload ? payload.message : payload;
        const details: unknown = typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : undefined;
        const data = details ?? this.parseCause(exception);

        if (Array.isArray(message)) {
            return { status: StatusEnum.FAIL, code: HttpStatus.BAD_REQUEST, message: 'Datos de entrada inválidos', data: message };
        }
        if (typeof message === 'string') {
            const status = httpStatus >= 500 ? StatusEnum.ERROR : StatusEnum.FAIL;
            return { status, code: httpStatus, message, data };
        }
        return { status: StatusEnum.ERROR, code: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Error desconocido' };
    }

    // Fuera de producción se muestra la causa para depurar, sin la ubicación interna
    private parseCause(exception: HttpException): unknown {
        const cause = exception.cause;
        if (process.env.NODE_ENV === 'production' || !cause) return undefined;
        if (cause instanceof Error) return { name: cause.name, message: cause.message };
        if (typeof cause === 'object') {
            const { location: _location, ...rest } = cause as Record<string, unknown>;
            return Object.keys(rest).length > 0 ? rest : undefined;
        }
        return cause;
    }

    private log(request: FastifyRequest, httpStatus: number, body: JSend, exception: unknown): void {
        const entry = {
            request: { id: request?.id, method: request?.method, url: maskUrl(request?.url) },
            status: httpStatus,
            message: body.message,
            cause: maskSensitive(exception instanceof HttpException ? exception.cause : exception),
        };
        if (httpStatus >= 500) this.logger.error(entry);
        else this.logger.warn(entry);
    }
}
