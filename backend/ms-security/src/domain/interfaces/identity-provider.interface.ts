// Token de inyección: las interfaces no existen en tiempo de ejecución
export const IDENTITY_PROVIDER = Symbol('IDENTITY_PROVIDER');

export interface IdentityAccount {
    username: string;
    email: string;
    fullName: string;
    enabled: boolean;
}

/**
 * Puerto del proveedor de identidad (Keycloak): autenticación, bloqueo por intentos y política de contraseñas viven
 * allí (SEG-01/02/03). SGIT solo da de alta, actualiza y cierra sesiones de las cuentas.
 */
export interface IdentityProvider {
    // Id de la cuenta con ese usuario exacto, o null
    findIdByUsername(username: string): Promise<string | null>;
    // Crea la cuenta con contraseña temporal: el proveedor exige cambiarla en el primer ingreso. Devuelve su id
    createAccount(account: IdentityAccount, temporaryPassword: string): Promise<string>;
    updateAccount(id: string, changes: Partial<IdentityAccount>): Promise<void>;
    setTemporaryPassword(id: string, password: string): Promise<void>;
    // Cierra las sesiones activas de la cuenta
    logout(id: string): Promise<void>;
    deleteAccount(id: string): Promise<void>;
}
