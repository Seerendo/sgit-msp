// Normaliza para control de duplicidad: "  Tp-Link " ≡ "tp-link", "Físico" ≡ "fisico"
export function normalizeName(value: string | null | undefined): string {
    return (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}
