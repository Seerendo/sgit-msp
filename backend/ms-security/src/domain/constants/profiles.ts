/** Perfiles base del SGIT-MSP (PDF §02). */
export enum ProfileCode {
    ADMIN = 'ADMIN',
    SUPERVISOR = 'SUPERVISOR',
    REGISTRADOR = 'REGISTRADOR',
    CONSULTA = 'CONSULTA',
}

export const PROFILE_NAMES: Record<ProfileCode, string> = {
    [ProfileCode.ADMIN]: 'Administrador',
    [ProfileCode.SUPERVISOR]: 'Supervisor',
    [ProfileCode.REGISTRADOR]: 'Registrador',
    [ProfileCode.CONSULTA]: 'Consulta',
};
