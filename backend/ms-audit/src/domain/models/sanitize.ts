const SECRET_KEYS = /pass(word)?|secret|token|hash|authorization/i;

/** Excluye secretos de los valores auditados (PDF AUD-01 / §04). */
export function sanitize(value: any, depth = 0): any {
    if (value === null || value === undefined || depth > 6) return value ?? null;
    if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
    if (typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value)
                .filter(([k]) => !SECRET_KEYS.test(k))
                .map(([k, v]) => [k, sanitize(v, depth + 1)]),
        );
    }
    return value;
}
