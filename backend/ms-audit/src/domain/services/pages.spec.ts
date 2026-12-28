import { isValidRange, toPage } from './pages';

describe('toPage', () => {
    it('calcula el total de páginas', () => {
        expect(toPage(['a'], 41, { page: 2, size: 20 })).toEqual({ items: ['a'], page: 2, size: 20, totalCount: 41, totalPages: 3 });
    });
    it('sin resultados tiene cero páginas', () => expect(toPage([], 0, { page: 1, size: 20 }).totalPages).toBe(0));
});

describe('isValidRange', () => {
    it('acepta rangos abiertos', () => {
        expect(isValidRange(undefined, '2026-01-01')).toBe(true);
        expect(isValidRange('2026-01-01', undefined)).toBe(true);
    });
    it('acepta inicio igual o anterior al fin', () => expect(isValidRange('2026-01-01', '2026-01-01')).toBe(true));
    it('rechaza inicio posterior al fin', () => expect(isValidRange('2026-02-01', '2026-01-01')).toBe(false));
});
