/** Normaliza para control de duplicidad: "  Tp-Link " ≡ "tp-link", "Físico" ≡ "fisico". */
export const normalizeName = (value: string) =>
    (value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
