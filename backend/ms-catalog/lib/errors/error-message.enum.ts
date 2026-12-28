import { HttpStatus } from '@nestjs/common';

export interface ErrorMessageEntry {
    CODE: number;
    MSG: string;
}

// Catálogo de errores de ms-catalog: todo error que sale de él usa una de estas entradas
export const ErrorMessage = {
    // 500
    INTERNAL_SERVER_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Se produjo un error interno en el servidor' },
    DATABASE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar la base de datos' },

    // 404
    CATALOG_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Catálogo no encontrado' },
    CATALOG_ITEM_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Valor de catálogo no encontrado' },
    CATALOG_REQUEST_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Solicitud no encontrada' },

    // 403
    INSTITUTIONAL_CATALOG_FORBIDDEN: {
        CODE: HttpStatus.FORBIDDEN,
        MSG: 'Los catálogos institucionales solo pueden modificarse por el administrador; registre una solicitud.',
    },

    // 400
    INVALID_PAYLOAD: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Datos de entrada inválidos' },
    INVALID_PARENT_ITEM: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Debe indicar el valor padre (ej.: la marca del modelo)' },

    // 409
    CATALOG_ITEM_ALREADY_EXISTS: { CODE: HttpStatus.CONFLICT, MSG: 'Ya existe un valor equivalente en el catálogo' },
    CATALOG_REQUEST_ALREADY_RESOLVED: { CODE: HttpStatus.CONFLICT, MSG: 'La solicitud ya fue resuelta' },
} satisfies Record<string, ErrorMessageEntry>;
