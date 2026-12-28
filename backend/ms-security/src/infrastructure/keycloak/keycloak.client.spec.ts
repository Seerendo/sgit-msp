import { toRepresentation } from './keycloak.client';

describe('toRepresentation', () => {
    it('reparte el nombre completo en nombres y apellidos', () => {
        expect(toRepresentation({ fullName: 'Ana María Pérez Gómez' })).toEqual({ firstName: 'Ana María', lastName: 'Pérez Gómez' });
        expect(toRepresentation({ fullName: 'Admin' })).toEqual({ firstName: 'Admin', lastName: 'Admin' });
    });

    it('solo incluye los campos presentes', () => expect(toRepresentation({ enabled: false })).toEqual({ enabled: false }));
});
