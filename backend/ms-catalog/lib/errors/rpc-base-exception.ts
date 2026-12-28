import { RpcException } from '@nestjs/microservices';

export interface ErrorDescription {
    // Clase donde se produjo el error (p. ej. 'UserService'); nunca una ruta del sistema de archivos
    location: string;
    function?: string;
    // Detalle técnico para los logs
    error?: string | string[];
}

/**
 * Excepción de los microservicios. El gateway responde con httpStatus y message; cause se registra en los logs y solo
 * se muestra al cliente fuera de producción (sin location). data es el detalle que el cliente necesita para corregir
 * la solicitud (validaciones, campos pendientes, códigos repetidos) y se le entrega siempre.
 */
export class RpcBaseException extends RpcException {
    constructor(message: string, httpStatus: number, cause?: ErrorDescription, data?: unknown) {
        super({ message, httpStatus, cause, data });
    }
}
