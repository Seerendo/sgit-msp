import { ErrorMessage } from './error-message.enum';
import type { ErrorMessageEntry } from './error-message.enum';
import { RpcBaseException } from './rpc-base-exception';

/**
 * Para usar en todo catch: una RpcBaseException ya clasificada se relanza tal cual (conserva su código HTTP);
 * cualquier otro error se convierte en la entrada del catálogo indicada (500 por defecto) con su mensaje como causa.
 */
export function toRpcException(
    error: unknown,
    location: string,
    fn: string,
    fallback: ErrorMessageEntry = ErrorMessage.INTERNAL_SERVER_ERROR,
): RpcBaseException {
    if (error instanceof RpcBaseException) return error;
    return new RpcBaseException(fallback.MSG, fallback.CODE, {
        location,
        function: fn,
        error: error instanceof Error ? error.message : String(error),
    });
}

/** Error de negocio del catálogo, con la ubicación para los logs y el detalle opcional para el cliente. */
export function rpcError(entry: ErrorMessageEntry, location: string, fn: string, data?: unknown): RpcBaseException {
    return new RpcBaseException(entry.MSG, entry.CODE, { location, function: fn }, data);
}
