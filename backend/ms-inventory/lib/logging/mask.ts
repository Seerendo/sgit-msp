/**
 * Enmascarado de datos personales y secretos para los logs. La lógica sigue recibiendo los datos completos:
 * esto solo afecta a lo que se escribe en los logs y en las causas de error.
 */

// Secretos y contenidos de archivos (base64): nunca se escribe nada (comparación en minúsculas)
const SECRET_KEYS = new Set(['password', 'currentpassword', 'newpassword', 'temporarypassword', 'token', 'secret', 'authorization', 'content']);

// Datos personales: se conservan los 4 primeros caracteres para correlacionar sin exponer el valor
const PERSONAL_KEYS = new Set(['identification', 'email', 'phone', 'fullname', 'responsible', 'contact']);

// Identificación, correo o teléfono: 4 primeros caracteres y el resto oculto (0123******)
function maskIdentification(value: unknown): string {
    if (value === undefined || value === null) return String(value);
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return text.length <= 4 ? '*'.repeat(text.length) : `${text.slice(0, 4)}${'*'.repeat(text.length - 4)}`;
}

const maskSecret = (value: unknown): string => (value === undefined || value === null ? String(value) : '***');

function maskField(key: string, value: unknown): unknown {
    if (Array.isArray(value)) return value.map((item) => maskField(key, item));
    return SECRET_KEYS.has(key) ? maskSecret(value) : maskIdentification(value);
}

// Copia del objeto con los campos sensibles enmascarados (no modifica el original)
export function maskSensitive<T>(value: T, depth = 0): T {
    if (depth > 8 || value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map((item: unknown) => maskSensitive(item, depth + 1)) as T;
    const masked: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        const lower = key.toLowerCase();
        masked[key] = SECRET_KEYS.has(lower) || PERSONAL_KEYS.has(lower) ? maskField(lower, item) : maskSensitive(item, depth + 1);
    }
    return masked as T;
}
