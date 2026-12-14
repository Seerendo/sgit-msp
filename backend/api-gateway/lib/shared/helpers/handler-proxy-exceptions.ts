import { HttpException, HttpStatus } from '@nestjs/common';
import { TimeoutError } from 'rxjs';

/** Traduce el error recibido de un microservicio a HttpException en el gateway. */
export function handleProxySendError(error: any): never {
    if (error?.httpStatus)
        throw new HttpException({ message: error.message, details: error.cause?.details }, error.httpStatus, { cause: error.cause });
    if (error instanceof TimeoutError) throw new HttpException('Tiempo de espera agotado con el microservicio', HttpStatus.GATEWAY_TIMEOUT);
    if (error?.code === 'ECONNREFUSED') throw new HttpException('Servicio no disponible', HttpStatus.SERVICE_UNAVAILABLE);
    if (typeof error === 'string') throw new HttpException(error, HttpStatus.INTERNAL_SERVER_ERROR);
    throw new HttpException(error?.message || 'Error desconocido', HttpStatus.INTERNAL_SERVER_ERROR);
}
