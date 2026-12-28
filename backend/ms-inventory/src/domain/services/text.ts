// Texto de un valor primitivo (celda, atributo o parámetro); vacío para objetos y ausentes
export const asText = (value: unknown): string =>
    typeof value === 'string'
        ? value
        : typeof value === 'number' || typeof value === 'boolean'
          ? String(value)
          : value instanceof Date
            ? value.toISOString()
            : '';

// Texto comparable: sin tildes, sin espacios extremos y en minúsculas
export const normalizeText = (value: unknown): string => asText(value).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

// Cifra con dos decimales
export const round2 = (value: number): number => Math.round(value * 100) / 100;
