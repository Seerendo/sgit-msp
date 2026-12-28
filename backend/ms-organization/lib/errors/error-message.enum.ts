import { HttpStatus } from '@nestjs/common';

export interface ErrorMessageEntry {
    CODE: number;
    MSG: string;
}

// Catálogo de errores de ms-organization: todo error que sale de él usa una de estas entradas
export const ErrorMessage = {
    // 500
    INTERNAL_SERVER_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Se produjo un error interno en el servidor' },
    DATABASE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar la base de datos' },

    // 404
    UNIT_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Unidad organizacional no encontrada' },
    PARENT_UNIT_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Unidad padre no encontrada' },

    // 400
    INVALID_PAYLOAD: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Datos de entrada inválidos' },
    INVALID_PARENT_UNIT: { CODE: HttpStatus.BAD_REQUEST, MSG: 'El tipo de unidad padre no es válido para la jerarquía oficial' },

    // 409
    UNIT_ALREADY_EXISTS: { CODE: HttpStatus.CONFLICT, MSG: 'Ya existe una unidad de ese tipo con el mismo código oficial' },
} satisfies Record<string, ErrorMessageEntry>;
