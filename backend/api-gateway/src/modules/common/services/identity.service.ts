import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, JWTPayload, jwtVerify } from 'jose';

import type { AuthUser } from 'lib/shared/interfaces/auth-user.interface';

import { MsClientService } from './ms-client.service';

interface KeycloakClaims extends JWTPayload {
    preferred_username?: string;
    email?: string;
    name?: string;
}

const MAX_CACHE_ENTRIES = 1000;

/**
 * Valida access tokens de Keycloak (firma por JWKS, emisor, audiencia y vigencia) y los traduce
 * al usuario SGIT. La identidad resuelta se reutiliza unos segundos para no consultar ms-security en
 * cada petición; un usuario desactivado o con permisos cambiados se refleja al vencer la caché.
 */
@Injectable()
export class IdentityService {
    private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
    private readonly issuer?: string;
    private readonly realmPath: string;
    private readonly audience: string;
    private readonly ttlMs: number;
    private readonly cache = new Map<string, { user: AuthUser; expiresAt: number }>();

    constructor(
        config: ConfigService,
        private readonly ms: MsClientService,
    ) {
        this.issuer = config.get<string>('KEYCLOAK_ISSUER') || undefined;
        this.audience = config.get<string>('KEYCLOAK_AUDIENCE', 'sgit-api');
        this.ttlMs = parseInt(config.get<string>('IDENTITY_CACHE_SECONDS', '30'), 10) * 1000;
        const realm = config.get<string>('KEYCLOAK_REALM', 'sgit');
        this.realmPath = `/realms/${realm}`;
        // Las claves se obtienen por la URL interna: solo nuestro Keycloak puede firmar un token válido.
        this.jwks = createRemoteJWKSet(new URL(`${config.getOrThrow<string>('KEYCLOAK_URL')}/realms/${realm}/protocol/openid-connect/certs`));
    }

    async authenticate(token: string, requestId: string): Promise<AuthUser> {
        let claims: KeycloakClaims;
        try {
            ({ payload: claims } = await jwtVerify<KeycloakClaims>(token, this.jwks, { issuer: this.issuer, audience: this.audience }));
            // Sin KEYCLOAK_ISSUER se admite cualquier dirección pública (IP, dominio, HTTP o HTTPS), pero siempre el mismo realm.
            if (!this.issuer && !claims.iss?.endsWith(this.realmPath)) throw new Error('Emisor no válido');
        } catch {
            throw new UnauthorizedException('Sesión no válida o expirada');
        }
        const { sub } = claims;
        if (!sub) throw new UnauthorizedException('Sesión no válida o expirada');
        const cached = this.cache.get(sub);
        if (cached && cached.expiresAt > Date.now()) return cached.user;

        // Un usuario no registrado o inactivo en SGIT recibe 403 (ms-security).
        const user = await this.ms.send<AuthUser>(
            'SECURITY',
            'GET_AUTH_USER',
            { sub, username: claims.preferred_username, email: claims.email, fullName: claims.name },
            { requestId },
        );
        if (this.cache.size >= MAX_CACHE_ENTRIES) this.cache.clear();
        this.cache.set(sub, { user, expiresAt: Date.now() + this.ttlMs });
        return user;
    }

    /** Fuerza a releer perfil, permisos y unidades (p. ej. tras cambiarlos en Administración). */
    invalidateAll() {
        this.cache.clear();
    }
}
