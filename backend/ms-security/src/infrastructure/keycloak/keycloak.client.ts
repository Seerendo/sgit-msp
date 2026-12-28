import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IdentityAccount, IdentityProvider } from '../../domain/interfaces/identity-provider.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';

const LOCATION = 'KeycloakClient';
const DEFAULT_TIMEOUT_MS = 10_000;
// Margen para renovar el token de la service account antes de que expire
const TOKEN_RENEWAL_MARGIN_MS = 10_000;

interface KeycloakUser {
    id: string;
}

interface KeycloakErrorBody {
    errorMessage?: string;
    error_description?: string;
    error?: string;
}

/**
 * Adaptador del proveedor de identidad sobre la API de administración de Keycloak, con la service account del cliente
 * "sgit-backend" (roles realm-management: manage-users, view-users, query-users).
 */
@Injectable()
export class KeycloakClient implements IdentityProvider {
    readonly #logger = new Logger(KeycloakClient.name);
    readonly #baseUrl: string;
    readonly #realm: string;
    readonly #timeoutMs: number;
    #token: { value: string; expiresAt: number } | null = null;

    constructor(private readonly config: ConfigService) {
        this.#baseUrl = this.config.getOrThrow<string>('KEYCLOAK_URL');
        this.#realm = this.config.get<string>('KEYCLOAK_REALM') || 'sgit';
        this.#timeoutMs = Number(this.config.get<string>('KEYCLOAK_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
    }

    async findIdByUsername(username: string): Promise<string | null> {
        const users = await this.request<KeycloakUser[]>('GET', `/users?exact=true&username=${encodeURIComponent(username)}`);
        return users?.[0]?.id ?? null;
    }

    async createAccount(account: IdentityAccount, temporaryPassword: string): Promise<string> {
        const response = await this.send('POST', '/users', {
            ...toRepresentation(account),
            emailVerified: true,
            credentials: [{ type: 'password', value: temporaryPassword, temporary: true }],
        });
        const id = response.headers.get('location')?.split('/').pop();
        if (!id) throw rpcError(ErrorMessage.IDENTITY_PROVIDER_REJECTED, LOCATION, 'createAccount');
        return id;
    }

    async updateAccount(id: string, changes: Partial<IdentityAccount>): Promise<void> {
        await this.send('PUT', `/users/${encodeURIComponent(id)}`, toRepresentation(changes));
    }

    async setTemporaryPassword(id: string, password: string): Promise<void> {
        await this.send('PUT', `/users/${encodeURIComponent(id)}/reset-password`, { type: 'password', value: password, temporary: true });
    }

    async logout(id: string): Promise<void> {
        await this.send('POST', `/users/${encodeURIComponent(id)}/logout`);
    }

    async deleteAccount(id: string): Promise<void> {
        await this.send('DELETE', `/users/${encodeURIComponent(id)}`);
    }

    private async request<T>(method: string, path: string, body?: unknown): Promise<T | undefined> {
        const text = await (await this.send(method, path, body)).text();
        return text ? (JSON.parse(text) as T) : undefined;
    }

    private async send(method: string, path: string, body?: unknown, retry = true): Promise<Response> {
        const response = await this.fetch(`${this.#baseUrl}/admin/realms/${this.#realm}${path}`, {
            method,
            headers: { authorization: `Bearer ${await this.accessToken()}`, ...(body ? { 'content-type': 'application/json' } : {}) },
            body: body ? JSON.stringify(body) : undefined,
        });
        // Token revocado o expirado antes de lo previsto: se renueva una vez
        if (response.status === 401 && retry) {
            this.#token = null;
            return this.send(method, path, body, false);
        }
        if (response.ok) return response;

        const detail = (await response.json().catch(() => ({}))) as KeycloakErrorBody;
        const message = detail.errorMessage || detail.error_description || detail.error || '';
        this.#logger.warn(`Keycloak ${method} ${path.split('?')[0]} → ${response.status} ${message}`);
        // Mensajes de Keycloak traducidos (los de política de contraseña llegan como claves de mensaje)
        if (response.status === 409 || /same username|same email|exists/i.test(message))
            throw rpcError(ErrorMessage.USER_ALREADY_EXISTS, LOCATION, 'send');
        if (/invalidPassword|password/i.test(message)) throw rpcError(ErrorMessage.PASSWORD_POLICY, LOCATION, 'send');
        if (response.status === 400)
            throw rpcError(ErrorMessage.IDENTITY_PROVIDER_INVALID_REQUEST, LOCATION, 'send', message ? [message] : undefined);
        throw rpcError(ErrorMessage.IDENTITY_PROVIDER_REJECTED, LOCATION, 'send');
    }

    private async accessToken(): Promise<string> {
        if (this.#token && this.#token.expiresAt > Date.now() + TOKEN_RENEWAL_MARGIN_MS) return this.#token.value;
        const response = await this.fetch(`${this.#baseUrl}/realms/${this.#realm}/protocol/openid-connect/token`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: this.config.getOrThrow<string>('KEYCLOAK_ADMIN_CLIENT_ID'),
                client_secret: this.config.getOrThrow<string>('KEYCLOAK_ADMIN_CLIENT_SECRET'),
            }),
        });
        if (!response.ok) throw rpcError(ErrorMessage.IDENTITY_PROVIDER_UNAVAILABLE, LOCATION, 'accessToken');
        const data = (await response.json()) as { access_token: string; expires_in: number };
        this.#token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
        return this.#token.value;
    }

    // fetch con tiempo límite: Keycloak caído o lento no debe colgar la solicitud
    private async fetch(url: string, init: RequestInit): Promise<Response> {
        try {
            return await fetch(url, { ...init, signal: AbortSignal.timeout(this.#timeoutMs) });
        } catch (error) {
            this.#logger.error(`Keycloak no disponible: ${(error as Error).message}`);
            throw rpcError(ErrorMessage.IDENTITY_PROVIDER_UNAVAILABLE, LOCATION, 'fetch');
        }
    }
}

// Keycloak separa nombres y apellidos: el nombre completo se reparte en dos mitades
export function toRepresentation(account: Partial<IdentityAccount>): Record<string, unknown> {
    const representation: Record<string, unknown> = {};
    if (account.username !== undefined) representation.username = account.username;
    if (account.email !== undefined) representation.email = account.email;
    if (account.enabled !== undefined) representation.enabled = account.enabled;
    if (account.fullName !== undefined) {
        const words = account.fullName.trim().split(/\s+/);
        const half = Math.ceil(words.length / 2);
        representation.firstName = words.slice(0, half).join(' ');
        representation.lastName = words.length > 1 ? words.slice(half).join(' ') : words[0];
    }
    return representation;
}
