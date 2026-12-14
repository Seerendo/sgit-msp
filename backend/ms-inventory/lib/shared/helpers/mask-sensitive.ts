const MASK = '••••••';

/** Enmascara campos sensibles cuando el usuario no tiene permiso (RN-15). */
export function maskSensitive<T extends Record<string, any>>(attributes: T, sensitiveKeys: string[], allowed: boolean): T {
    if (allowed || !attributes) return attributes;
    const copy: Record<string, any> = { ...attributes };
    for (const key of sensitiveKeys) if (copy[key] !== undefined && copy[key] !== null && copy[key] !== '') copy[key] = MASK;
    return copy as T;
}

/** Elimina campos sensibles (para exportación/auditoría). */
export function stripSensitive<T extends Record<string, any>>(attributes: T, sensitiveKeys: string[]): T {
    if (!attributes) return attributes;
    const copy: Record<string, any> = { ...attributes };
    for (const key of sensitiveKeys) delete copy[key];
    return copy as T;
}
