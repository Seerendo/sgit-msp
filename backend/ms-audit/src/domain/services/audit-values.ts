// Claves que nunca se guardan en el registro de auditoría (PDF AUD-01 / §04)
const SECRET_KEYS = /pass(word)?|secret|token|hash|authorization/i;

// Profundidad máxima que se recorre: los valores auditados son registros planos con pocos niveles
const MAX_DEPTH = 6;

function withoutSecretsAt(value: unknown, depth: number): unknown {
    if (value === null || value === undefined || depth > MAX_DEPTH) return value ?? null;
    if (Array.isArray(value)) return value.map((item) => withoutSecretsAt(item, depth + 1));
    if (typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
                .filter(([key]) => !SECRET_KEYS.test(key))
                .map(([key, item]) => [key, withoutSecretsAt(item, depth + 1)]),
        );
    }
    return value;
}

// Copia de los valores auditados sin las claves secretas, en cualquier nivel
export function withoutSecrets(values: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
    if (!values) return null;
    return withoutSecretsAt(values, 0) as Record<string, unknown>;
}
