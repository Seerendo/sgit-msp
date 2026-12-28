import { QueryFailedError } from 'typeorm';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';

const driverCode = (error: unknown): string | undefined =>
    error instanceof QueryFailedError ? (error.driverError as { code?: string } | undefined)?.code : undefined;

// 23505 = unique_violation de PostgreSQL
export const isUniqueViolation = (error: unknown): boolean => driverCode(error) === '23505';

/**
 * Convierte cualquier error de la consulta en una RpcBaseException del catálogo. De un QueryFailedError solo se conserva
 * el mensaje del driver: el error de TypeORM lleva la consulta y sus parámetros.
 */
export function databaseError(error: unknown, location: string, fn: string): RpcBaseException {
    if (error instanceof RpcBaseException) return error;
    const detail =
        error instanceof QueryFailedError
            ? ((error.driverError as { message?: string } | undefined)?.message ?? driverCode(error) ?? 'QueryFailedError')
            : error instanceof Error
              ? error.message
              : String(error);
    return new RpcBaseException(ErrorMessage.DATABASE_ERROR.MSG, ErrorMessage.DATABASE_ERROR.CODE, { location, function: fn, error: detail });
}

// Escapa los comodines de LIKE para que el texto se busque literalmente
export const escapeLike = (text: string): string => text.replace(/[\\%_]/g, (char) => `\\${char}`);
