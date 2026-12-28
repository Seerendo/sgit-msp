import { HttpStatus } from '@nestjs/common';

export interface ErrorMessageEntry {
    CODE: number;
    MSG: string;
}

// Catálogo de errores de ms-audit: todo error que sale de él usa una de estas entradas
export const ErrorMessage = {
    // 500
    INTERNAL_SERVER_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Se produjo un error interno en el servidor' },
    DATABASE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar la base de datos' },

    // 400
    INVALID_PAYLOAD: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Datos de entrada inválidos' },
    INVALID_DATE_RANGE: { CODE: HttpStatus.BAD_REQUEST, MSG: 'El rango de fechas no es válido' },
} satisfies Record<string, ErrorMessageEntry>;
