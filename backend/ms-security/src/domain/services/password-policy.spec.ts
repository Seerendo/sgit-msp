import { satisfiesPasswordPolicy } from './password-policy';

describe('satisfiesPasswordPolicy', () => {
    it('exige longitud y variedad de caracteres', () => {
        expect(satisfiesPasswordPolicy('Corta1!')).toBe(false);
        expect(satisfiesPasswordPolicy('sinmayusculas1!')).toBe(false);
        expect(satisfiesPasswordPolicy('SinSimbolos123')).toBe(false);
        expect(satisfiesPasswordPolicy('Valida#2026x')).toBe(true);
    });

    it('rechaza contraseñas que contienen el usuario', () => expect(satisfiesPasswordPolicy('Xjperez#2026', 'JPerez')).toBe(false));
});
