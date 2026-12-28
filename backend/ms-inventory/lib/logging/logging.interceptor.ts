import { HttpStatus, Injectable } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { Observable } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { maskSensitive } from './mask';

// Código HTTP con el que responderá el gateway: el de la RpcBaseException o 500 para cualquier otro error
function httpStatusOf(error: unknown): number {
    const payload = error instanceof RpcException ? error.getError() : undefined;
    const status = typeof payload === 'object' && payload !== null ? (payload as { httpStatus?: unknown }).httpStatus : undefined;
    return typeof status === 'number' ? status : HttpStatus.INTERNAL_SERVER_ERROR;
}

/** Registra cada mensaje TCP recibido (con los datos sensibles enmascarados), su duración y su resultado. */
@Injectable()
export class MicroserviceLoggingInterceptor implements NestInterceptor {
    constructor(@InjectPinoLogger(MicroserviceLoggingInterceptor.name) private readonly logger: PinoLogger) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        const pattern = context.switchToRpc().getContext<{ getPattern?: () => string }>()?.getPattern?.() ?? context.getHandler().name;
        const data: unknown = context.switchToRpc().getData();
        const start = Date.now();

        // Los campos sensibles se registran enmascarados
        this.logger.info({ pattern, data: maskSensitive(data) }, 'Mensaje recibido');

        return next.handle().pipe(
            tap(() => this.logger.info({ pattern, responseTime: Date.now() - start }, 'Mensaje procesado')),
            catchError((err: unknown) => {
                // 4xx: respuesta esperada por datos del cliente (WARN); 5xx: fallo del servicio (ERROR)
                const httpStatus = httpStatusOf(err);
                const log = { pattern, httpStatus, responseTime: Date.now() - start, error: err instanceof Error ? err.message : undefined };
                if (httpStatus < Number(HttpStatus.INTERNAL_SERVER_ERROR)) this.logger.warn(log, 'Solicitud rechazada');
                else this.logger.error(log, 'Error procesando mensaje');
                throw err;
            }),
        );
    }
}
