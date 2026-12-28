import { normalizeName } from './catalog-names';

describe('normalizeName', () => {
    it('quita tildes, espacios repetidos y mayúsculas', () => expect(normalizeName('  Físico   Tp-Link ')).toBe('fisico tp-link'));
    it('tolera valores vacíos', () => {
        expect(normalizeName(null)).toBe('');
        expect(normalizeName(undefined)).toBe('');
    });
});
