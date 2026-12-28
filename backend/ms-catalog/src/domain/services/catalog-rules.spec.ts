import { CatalogKind } from '../constants/catalog-kinds';
import type { Catalog, CatalogItem } from '../interfaces/catalog.interface';
import { canEditCatalog, isValidParent } from './catalog-rules';

const catalog = (kind: CatalogKind, parentCatalogCode: string | null = null): Catalog => ({
    id: 'c',
    code: 'MODEL',
    name: 'Modelo',
    kind,
    parentCatalogCode,
});
const item = (catalogCode: string): CatalogItem => ({
    id: 'i',
    catalogId: 'p',
    catalogCode,
    name: 'Dell',
    normalizedName: 'dell',
    parentItemId: null,
    active: true,
});

describe('canEditCatalog', () => {
    it('institucional: solo el administrador', () => {
        expect(canEditCatalog(catalog(CatalogKind.INSTITUCIONAL), 'ADMIN')).toBe(true);
        expect(canEditCatalog(catalog(CatalogKind.INSTITUCIONAL), 'REGISTRADOR')).toBe(false);
        expect(canEditCatalog(catalog(CatalogKind.INSTITUCIONAL), undefined)).toBe(false);
    });
    it('tecnológico: cualquier perfil', () => expect(canEditCatalog(catalog(CatalogKind.TECNOLOGICO), 'REGISTRADOR')).toBe(true));
});

describe('isValidParent', () => {
    it('acepta un padre del catálogo padre', () => expect(isValidParent(catalog(CatalogKind.TECNOLOGICO, 'BRAND'), item('BRAND'))).toBe(true));
    it('rechaza un padre de otro catálogo o inexistente', () => {
        expect(isValidParent(catalog(CatalogKind.TECNOLOGICO, 'BRAND'), item('CPU'))).toBe(false);
        expect(isValidParent(catalog(CatalogKind.TECNOLOGICO, 'BRAND'), null)).toBe(false);
    });
});
