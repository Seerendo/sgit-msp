import { maskSensitive, stripSensitive } from './sensitive-fields';
import { asText, normalizeText, round2 } from './text';
import { canAccessUnit, intersectUnits, scopedUnitIds } from './unit-access';

describe('unit-access', () => {
    it('el administrador no tiene restricción; sin usuario no hay acceso', () => {
        expect(scopedUnitIds('ADMIN', ['u1'])).toBeNull();
        expect(scopedUnitIds(undefined, undefined)).toEqual([]);
        expect(canAccessUnit('REGISTRADOR', ['u1'], 'u1')).toBe(true);
        expect(canAccessUnit('REGISTRADOR', ['u1'], 'u2')).toBe(false);
    });

    it('intersectUnits trata null como sin restricción', () => {
        expect(intersectUnits(null, ['a'])).toEqual(['a']);
        expect(intersectUnits(['a', 'b'], null)).toEqual(['a', 'b']);
        expect(intersectUnits(['a', 'b'], ['b', 'c'])).toEqual(['b']);
    });
});

describe('sensitive-fields', () => {
    it('enmascara solo valores presentes y sin permiso', () => {
        expect(maskSensitive({ ip: '10.0.0.1', mac: '', code: 'A' }, ['ip', 'mac'], false)).toEqual({ ip: '••••••', mac: '', code: 'A' });
        expect(maskSensitive({ ip: '10.0.0.1' }, ['ip'], true)).toEqual({ ip: '10.0.0.1' });
        expect(stripSensitive({ ip: '10.0.0.1', code: 'A' }, ['ip'])).toEqual({ code: 'A' });
    });
});

describe('text', () => {
    it('asText solo convierte primitivos y fechas', () => {
        expect(asText(5)).toBe('5');
        expect(asText({ a: 1 })).toBe('');
        expect(asText(new Date('2026-01-02T00:00:00.000Z'))).toBe('2026-01-02T00:00:00.000Z');
    });

    it('normalizeText quita tildes y espacios; round2 redondea a dos decimales', () => {
        expect(normalizeText('  Código Sí ')).toBe('codigo si');
        expect(round2(66.6666)).toBe(66.67);
    });
});
