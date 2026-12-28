import { withoutSecrets } from './audit-values';

describe('withoutSecrets', () => {
    it('devuelve null sin valores', () => {
        expect(withoutSecrets(null)).toBeNull();
        expect(withoutSecrets(undefined)).toBeNull();
    });

    it('quita claves secretas en cualquier nivel y conserva el resto', () => {
        const values = { name: 'Ana', password: 'x', nested: { token: 't', code: 'A1', list: [{ passwordHash: 'h', ok: 1 }] } };
        expect(withoutSecrets(values)).toEqual({ name: 'Ana', nested: { code: 'A1', list: [{ ok: 1 }] } });
    });

    it('no modifica el objeto original', () => {
        const values = { secret: 's', keep: true };
        withoutSecrets(values);
        expect(values).toEqual({ secret: 's', keep: true });
    });

    it('corta la recursión en la profundidad máxima', () => {
        const deep = { a: { b: { c: { d: { e: { f: { g: { password: 'x' } } } } } } } };
        const result = withoutSecrets(deep) as { a: { b: { c: { d: { e: { f: { g: unknown } } } } } } };
        expect(result.a.b.c.d.e.f.g).toEqual({ password: 'x' });
    });
});
