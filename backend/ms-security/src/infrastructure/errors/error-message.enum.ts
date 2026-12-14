export const SecurityErrors = {
    USER_EXISTS: 'Ya existe un usuario con ese nombre de usuario o correo',
    USER_NOT_FOUND: 'Usuario no encontrado',
    PROFILE_NOT_FOUND: 'Perfil no encontrado',
    ACCOUNT_NOT_ENABLED: 'Su cuenta no está habilitada en SGIT-MSP. Solicite el alta al administrador del sistema.',
    PASSWORD_REQUIRED: 'Indique una contraseña temporal para el nuevo usuario',
    PASSWORD_POLICY:
        'La contraseña debe tener al menos 10 caracteres e incluir mayúsculas, minúsculas, números y símbolos, y no puede contener el usuario',
    IDP_UNAVAILABLE: 'No se pudo contactar al servicio de identidad (Keycloak). Intente nuevamente.',
    IDP_REJECTED: 'El servicio de identidad rechazó la operación',
    INVALID_PERMISSION: 'Permiso no reconocido',
};
