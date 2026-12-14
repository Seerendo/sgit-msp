import { ArgumentsHost, Catch, HttpException, HttpStatus, Logger, RpcExceptionFilter } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { Observable, throwError } from 'rxjs';
import { QueryFailedError } from 'typeorm';

import { ErrorMessage } from '../../errors/error-message';

/**
 * Filtro global para microservicios: normaliza cualquier error a { message, httpStatus, cause }
 * para que el gateway lo traduzca con handleProxySendError.
 */
@Catch()
export class RpcAllExceptionsFilter implements RpcExceptionFilter<any> {
    private readonly logger = new Logger('RpcException');

    catch(exception: any, host: ArgumentsHost): Observable<any> {
        const pattern = host.switchToRpc().getContext()?.args?.[1] ?? host.getArgByIndex(1);

        if (exception instanceof RpcException) {
            const err = exception.getError() as any;
            if (err?.httpStatus >= 500) this.logger.error({ pattern, err });
            return throwError(() => err);
        }

        if (exception instanceof HttpException) {
            const res = exception.getResponse() as any;
            return throwError(() => ({ message: res?.message ?? exception.message, httpStatus: exception.getStatus() }));
        }

        if (exception instanceof QueryFailedError) {
            const driverError = (exception as any).driverError;
            // 23505 = unique_violation (ej.: código de inventario duplicado en la unidad)
            if (driverError?.code === '23505') {
                return throwError(() => ({ message: 'Registro duplicado', httpStatus: HttpStatus.CONFLICT, cause: { details: driverError.detail } }));
            }
        }

        this.logger.error({ pattern, message: exception?.message, stack: exception?.stack });
        return throwError(() => ({ message: ErrorMessage.INTERNAL_SERVER_ERROR, httpStatus: HttpStatus.INTERNAL_SERVER_ERROR }));
    }
}
