import { HttpStatus } from '@nestjs/common';

export interface ErrorMessageEntry {
    CODE: number;
    MSG: string;
}

// Catálogo de errores de ms-inventory: todo error que sale de él usa una de estas entradas
export const ErrorMessage = {
    // 500
    INTERNAL_SERVER_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Se produjo un error interno en el servidor' },
    DATABASE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar la base de datos' },
    SPREADSHEET_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'No se pudo generar el archivo .xlsx' },
    CATALOG_SERVICE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar el servicio de catálogos' },
    ORGANIZATION_SERVICE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar el servicio de unidades organizacionales' },

    // 503
    CATALOG_SERVICE_UNAVAILABLE: { CODE: HttpStatus.SERVICE_UNAVAILABLE, MSG: 'El servicio de catálogos no está disponible. Intente nuevamente.' },
    ORGANIZATION_SERVICE_UNAVAILABLE: {
        CODE: HttpStatus.SERVICE_UNAVAILABLE,
        MSG: 'El servicio de unidades organizacionales no está disponible. Intente nuevamente.',
    },

    // 404
    VERSION_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Versión de inventario no encontrada' },
    RECORD_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Registro no encontrado en el borrador' },
    EQUIPMENT_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Equipo no encontrado' },
    DESTINATION_UNIT_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Unidad de destino no encontrada' },
    TRANSFER_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Solicitud de traslado no encontrada' },
    IMPORT_BATCH_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Lote no encontrado' },

    // 403
    FORBIDDEN: { CODE: HttpStatus.FORBIDDEN, MSG: 'No tiene permisos para realizar esta acción' },
    UNIT_NOT_ASSIGNED: { CODE: HttpStatus.FORBIDDEN, MSG: 'La unidad organizacional no está asignada al usuario' },
    SELF_APPROVAL: { CODE: HttpStatus.FORBIDDEN, MSG: 'No se permite aprobar un inventario enviado por el mismo usuario' },
    SENSITIVE_EXPORT_FORBIDDEN: { CODE: HttpStatus.FORBIDDEN, MSG: 'No tiene permiso para exportar datos sensibles' },

    // 400
    INVALID_PAYLOAD: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Datos de entrada inválidos' },
    INVALID_ATTRIBUTES: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Datos inválidos' },
    CONTEXT_KIND: { CODE: HttpStatus.BAD_REQUEST, MSG: 'La operación no corresponde al tipo de contexto' },
    INVALID_QUESTION: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Pregunta no reconocida para el contexto' },
    NA_JUSTIFICATION: { CODE: HttpStatus.BAD_REQUEST, MSG: 'La respuesta "No aplica" requiere una justificación breve (RN-06)' },
    EQUIPMENT_CODE_REQUIRED: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Debe indicar el código de inventario de cada equipo' },
    LINK_IDENTIFIER_REQUIRED: { CODE: HttpStatus.BAD_REQUEST, MSG: 'La identificación del enlace es obligatoria' },
    INTERNET_LINK_UNKNOWN: {
        CODE: HttpStatus.BAD_REQUEST,
        MSG: 'El enlace indicado no está registrado en Servicios de Internet (INV-08) de este inventario',
    },
    COMPARE_OTHER_UNIT: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Solo se pueden comparar versiones de la misma unidad' },
    HISTORY_DATE_REQUIRED: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Para consultar una versión histórica indique la fecha de corte' },
    REVIEW_OBSERVATION_REQUIRED: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Debe registrar al menos una observación' },
    TRANSFER_SAME_UNIT: { CODE: HttpStatus.BAD_REQUEST, MSG: 'La unidad de destino debe ser distinta a la de origen' },
    INVALID_TRANSFER_REASON: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Motivo de traslado inválido' },
    IMPORT_NOT_SUPPORTED: { CODE: HttpStatus.BAD_REQUEST, MSG: 'La carga masiva aplica solo a contextos de equipos' },
    IMPORT_FILE: { CODE: HttpStatus.BAD_REQUEST, MSG: 'No se pudo leer el archivo .xlsx o no corresponde a la plantilla' },
    IMPORT_TOO_MANY_ROWS: { CODE: HttpStatus.BAD_REQUEST, MSG: 'El archivo supera el máximo de filas permitido' },

    // 409
    CONCURRENCY: { CODE: HttpStatus.CONFLICT, MSG: 'Otro usuario modificó el registro. Recargue los datos antes de guardar (RN-14).' },
    NO_DRAFT: { CODE: HttpStatus.CONFLICT, MSG: 'La unidad no tiene un borrador abierto. Abra el inventario para editarlo.' },
    NOT_EDITABLE: { CODE: HttpStatus.CONFLICT, MSG: 'El inventario no se puede editar en su estado actual' },
    DUPLICATE_CODE: { CODE: HttpStatus.CONFLICT, MSG: 'El código de inventario ya existe en la unidad (RN-08)' },
    DUPLICATE_IN_BATCH: { CODE: HttpStatus.CONFLICT, MSG: 'Códigos repetidos dentro del lote (RN-09)' },
    DUPLICATE_LINK: { CODE: HttpStatus.CONFLICT, MSG: 'La identificación del enlace ya existe en la unidad' },
    NOT_PENDING: { CODE: HttpStatus.CONFLICT, MSG: 'La versión no está pendiente de revisión' },
    TRANSFER_PENDING: { CODE: HttpStatus.CONFLICT, MSG: 'El equipo ya tiene un traslado pendiente' },
    TRANSFER_CODE_TAKEN: { CODE: HttpStatus.CONFLICT, MSG: 'El código del equipo ya existe en la unidad de destino' },
    TRANSFER_NOT_PENDING: { CODE: HttpStatus.CONFLICT, MSG: 'El traslado no está pendiente' },
    IMPORT_HAS_ERRORS: { CODE: HttpStatus.CONFLICT, MSG: 'El lote tiene errores; corrija el archivo y vuelva a validarlo' },
    IMPORT_DONE: { CODE: HttpStatus.CONFLICT, MSG: 'El lote ya fue importado' },

    // 422
    CONTEXT_DISABLED: { CODE: HttpStatus.UNPROCESSABLE_ENTITY, MSG: 'El contexto no está habilitado para esta unidad' },
    FIREWALL_DISABLED: { CODE: HttpStatus.UNPROCESSABLE_ENTITY, MSG: 'Para registrar firewall, responda "Sí" a "¿Dispone de firewall?"' },
    INCOMPLETE: { CODE: HttpStatus.UNPROCESSABLE_ENTITY, MSG: 'El inventario tiene campos obligatorios pendientes; no se puede enviar a revisión' },
} satisfies Record<string, ErrorMessageEntry>;
