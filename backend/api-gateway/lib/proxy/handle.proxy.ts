import { HttpException, HttpStatus } from '@nestjs/common';
import { TimeoutError } from 'rxjs';

interface RpcExceptionResponse {
    message: string;
    httpStatus: number;
    cause?: { location?: string; function?: string; error?: unknown };
    data?: unknown;
}

// Errores de red al contactar al microservicio: no se expone su dirección interna al cliente
const CONNECTION_ERRORS = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE']);

const isRpcError = (error: unknown): error is RpcExceptionResponse => typeof (error as RpcExceptionResponse)?.httpStatus === 'number';

/**
 * Traduce el error de un microservicio a una HttpException para el filtro JSend. El cuerpo ({ message, data }) es lo
 * que ve el cliente: data lleva el detalle que el microservicio entrega para que el cliente actúe en una respuesta 4xx
 * (validaciones, rowVersion vigente, pendientes del envío, códigos duplicados). La causa completa queda en exception.cause.
 */
export function handleProxySendError(error: unknown): never {
    if (isRpcError(error)) {
        const data = error.httpStatus < Number(HttpStatus.INTERNAL_SERVER_ERROR) ? error.data : undefined;
        throw new HttpException({ message: error.message, data }, error.httpStatus, { cause: error.cause });
    }
    if (error instanceof TimeoutError || CONNECTION_ERRORS.has((error as { code?: string })?.code ?? '')) {
        throw new HttpException({ message: 'Servicio no disponible temporalmente' }, HttpStatus.SERVICE_UNAVAILABLE, { cause: error });
    }
    throw new HttpException({ message: 'Error interno del servicio' }, HttpStatus.INTERNAL_SERVER_ERROR, { cause: error });
}
