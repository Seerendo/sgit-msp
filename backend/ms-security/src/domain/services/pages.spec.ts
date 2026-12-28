import { toPage } from './pages';

describe('toPage', () => {
    it('calcula el total de páginas', () => expect(toPage(['a'], 21, { page: 1, size: 20 }).totalPages).toBe(2));
});
