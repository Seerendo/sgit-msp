import { HttpStatus } from '@nestjs/common';

export interface ErrorMessageEntry {
    CODE: number;
    MSG: string;
}

// Catálogo de errores de ms-security: todo error que sale de él usa una de estas entradas
export const ErrorMessage = {
    // 500
    INTERNAL_SERVER_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Se produjo un error interno en el servidor' },
    DATABASE_ERROR: { CODE: HttpStatus.INTERNAL_SERVER_ERROR, MSG: 'Error al consultar la base de datos' },

    // 502 / 503: Keycloak
    IDENTITY_PROVIDER_REJECTED: { CODE: HttpStatus.BAD_GATEWAY, MSG: 'El servicio de identidad rechazó la operación' },
    IDENTITY_PROVIDER_UNAVAILABLE: {
        CODE: HttpStatus.SERVICE_UNAVAILABLE,
        MSG: 'No se pudo contactar al servicio de identidad (Keycloak). Intente nuevamente.',
    },

    // 404
    USER_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Usuario no encontrado' },
    PROFILE_NOT_FOUND: { CODE: HttpStatus.NOT_FOUND, MSG: 'Perfil no encontrado' },

    // 403
    ACCOUNT_NOT_ENABLED: {
        CODE: HttpStatus.FORBIDDEN,
        MSG: 'Su cuenta no está habilitada en SGIT-MSP. Solicite el alta al administrador del sistema.',
    },

    // 400
    INVALID_PAYLOAD: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Datos de entrada inválidos' },
    PASSWORD_REQUIRED: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Indique una contraseña temporal para el nuevo usuario' },
    PASSWORD_POLICY: {
        CODE: HttpStatus.BAD_REQUEST,
        MSG: 'La contraseña debe tener al menos 10 caracteres e incluir mayúsculas, minúsculas, números y símbolos, y no puede contener el usuario',
    },
    INVALID_PERMISSION: { CODE: HttpStatus.BAD_REQUEST, MSG: 'Permiso no reconocido' },
    IDENTITY_PROVIDER_INVALID_REQUEST: { CODE: HttpStatus.BAD_REQUEST, MSG: 'El servicio de identidad rechazó la operación' },

    // 409
    USER_ALREADY_EXISTS: { CODE: HttpStatus.CONFLICT, MSG: 'Ya existe un usuario con ese nombre de usuario o correo' },
} satisfies Record<string, ErrorMessageEntry>;
