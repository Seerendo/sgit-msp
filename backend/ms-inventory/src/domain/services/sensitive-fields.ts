import type { Attributes } from '../interfaces/inventory.interface';

const MASK = '••••••';

// Enmascara los campos sensibles con valor cuando el usuario no tiene permiso (RN-15)
export function maskSensitive(attributes: Attributes, sensitiveKeys: string[], allowed: boolean): Attributes {
    if (allowed) return attributes;
    const copy = { ...attributes };
    for (const key of sensitiveKeys) if (copy[key] !== undefined && copy[key] !== null && copy[key] !== '') copy[key] = MASK;
    return copy;
}

// Quita los campos sensibles (escrituras sin permiso, exportación)
export function stripSensitive(attributes: Attributes, sensitiveKeys: string[]): Attributes {
    return Object.fromEntries(Object.entries(attributes).filter(([key]) => !sensitiveKeys.includes(key)));
}
