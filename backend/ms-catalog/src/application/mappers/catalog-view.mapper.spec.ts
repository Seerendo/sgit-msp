import { toCatalogItemView } from './catalog-view.mapper';

describe('toCatalogItemView', () => {
    it('expone solo los campos públicos del valor', () => {
        const item = { id: 'i', catalogId: 'c', catalogCode: 'BRAND', name: 'Dell', normalizedName: 'dell', parentItemId: null, active: true };
        expect(toCatalogItemView(item)).toEqual({ id: 'i', catalogCode: 'BRAND', name: 'Dell', parentItemId: null, active: true });
    });
});
