import { CatalogCode } from '../constants/catalog-codes';
import { InventoryContext } from '../constants/inventory-contexts';
import type { ContextDefinition } from '../constants/inventory-contexts';
import type { CatalogItemRef } from '../interfaces/catalog-item.interface';
import { catalogIdsOf, isEmpty, linkRefsOf, requiredStatus, sanitizeAttributes, validateCatalogRefs } from './attributes';

const BRAND = '11111111-1111-4111-8111-111111111111';
const MODEL = '22222222-2222-4222-8222-222222222222';
const OTHER_MODEL = '33333333-3333-4333-8333-333333333333';

const definition: ContextDefinition = {
    context: InventoryContext.SERVIDORES,
    screen: 'INV-03',
    title: 'Servidores',
    kind: 'equipment',
    description: '',
    questions: [],
    fields: [
        { key: 'code', label: 'Código', type: 'text', required: 'yes', maxLength: 5 },
        { key: 'brandId', label: 'Marca', type: 'catalog', required: 'yes', catalog: CatalogCode.BRAND },
        { key: 'modelId', label: 'Modelo', type: 'catalog', required: 'no', catalog: CatalogCode.MODEL, filterBy: 'brandId' },
        { key: 'cores', label: 'Núcleos', type: 'integer', required: 'no', min: 0, exclusiveMin: true },
        { key: 'ip', label: 'IP', type: 'ip', required: 'no' },
        { key: 'link', label: 'Enlace', type: 'internet-link', required: 'no' },
        { key: 'notes', label: 'Notas', type: 'text', required: 'cond', condition: { field: 'ip', filled: true } },
    ],
};

const item = (id: string, catalogCode: string, parentItemId: string | null = null, active = true): CatalogItemRef => ({
    id,
    catalogCode,
    name: id,
    parentItemId,
    active,
});

describe('attributes', () => {
    it('isEmpty reconoce vacíos', () => {
        expect([undefined, null, '', []].every(isEmpty)).toBe(true);
        expect(isEmpty(0)).toBe(false);
    });

    it('sanitizeAttributes normaliza y reporta formatos inválidos', () => {
        const { clean, errors } = sanitizeAttributes(definition, { code: '  ABC ', cores: '4', ip: '10.0.0.1', extra: 'x' });
        expect(clean).toEqual({ code: 'ABC', cores: 4, ip: '10.0.0.1' });
        expect(errors).toEqual([]);

        const invalid = sanitizeAttributes(definition, { code: 'ABCDEFG', cores: 0, ip: '999.1.1.1', brandId: 'x' });
        expect(invalid.errors.map((error) => error.field)).toEqual(['code', 'brandId', 'cores', 'ip']);
    });

    it('validateCatalogRefs exige catálogo correcto y dependencia del padre', () => {
        const items = { [BRAND]: item(BRAND, 'BRAND'), [MODEL]: item(MODEL, 'MODEL', BRAND), [OTHER_MODEL]: item(OTHER_MODEL, 'MODEL', 'otra') };
        expect(validateCatalogRefs(definition, { brandId: BRAND, modelId: MODEL }, items)).toEqual([]);
        expect(validateCatalogRefs(definition, { brandId: BRAND, modelId: OTHER_MODEL }, items)[0].field).toBe('modelId');
        expect(validateCatalogRefs(definition, { brandId: MODEL }, items)[0].cause).toBe('Valor no pertenece al catálogo');
    });

    it('requiredStatus incluye obligatorios condicionales', () => {
        expect(requiredStatus(definition, { code: 'A', brandId: BRAND }, {})).toEqual({ total: 2, missing: [] });
        expect(requiredStatus(definition, { code: 'A', ip: '10.0.0.1' }, {}).missing.map((field) => field.field)).toEqual(['brandId', 'notes']);
    });

    it('extrae ids de catálogo y referencias de enlaces', () => {
        expect(catalogIdsOf(definition, { brandId: BRAND, modelId: MODEL })).toEqual([BRAND, MODEL]);
        expect(linkRefsOf(definition, { link: 'ENL-1' }).map((reference) => reference.value)).toEqual(['ENL-1']);
    });
});
