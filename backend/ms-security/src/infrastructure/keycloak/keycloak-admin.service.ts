import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RpcBadRequestException, RpcBaseException, RpcConflictException } from 'lib/shared/errors';

import { SecurityErrors } from '../errors/error-message.enum';

export interface KeycloakUserInput {
    username: string;
    email: string;
    fullName: string;
    enabled: boolean;
}

interface KeycloakUser {
    id: string;
    username: string;
    email?: string;
    enabled: boolean;
}

/** Mensajes de Keycloak traducidos (los de política de contraseña llegan como claves de mensaje). */
const KC_MESSAGES: Array<[RegExp, string]> = [
    [/same username|same email|exists/i, SecurityErrors.USER_EXISTS],
    [/invalidPassword|password/i, SecurityErrors.PASSWORD_POLICY],
];

/**
 * Cliente de la API de administración de Keycloak con la service account del cliente "sgit-backend"
 * (roles realm-management: manage-users, view-users, query-users).
 */
@Injectable()
export class KeycloakAdminService {
    private readonly logger = new Logger(KeycloakAdminService.name);
    private token: { value: string; expiresAt: number } | null = null;

    constructor(private readonly config: ConfigService) {}

    private get baseUrl() {
        return this.config.get<string>('KEYCLOAK_URL');
    }

    private get realm() {
        return this.config.get<string>('KEYCLOAK_REALM') || 'sgit';
    }

    async findByUsername(username: string): Promise<KeycloakUser | null> {
        const users = await this.request<KeycloakUser[]>('GET', `/users?exact=true&username=${encodeURIComponent(username)}`);
        return users?.[0] ?? null;
    }

    /** Crea el usuario con contraseña temporal: Keycloak exigirá cambiarla en el primer ingreso (SEG-03). */
    async createUser(input: KeycloakUserInput, temporaryPassword: string): Promise<string> {
        const res = await this.raw('POST', '/users', {
            ...this.toRepresentation(input),
            emailVerified: true,
            credentials: [{ type: 'password', value: temporaryPassword, temporary: true }],
        });
        const id = res.headers.get('location')?.split('/').pop();
        if (!id) throw new RpcBaseException(SecurityErrors.IDP_REJECTED, HttpStatus.BAD_GATEWAY);
        return id;
    }

    updateUser(id: string, input: Partial<KeycloakUserInput>) {
        return this.request('PUT', `/users/${id}`, this.toRepresentation(input));
    }

    setTemporaryPassword(id: string, password: string) {
        return this.request('PUT', `/users/${id}/reset-password`, { type: 'password', value: password, temporary: true });
    }

    /** Cierra las sesiones activas del usuario (al desactivarlo). */
    logout(id: string) {
        return this.request('POST', `/users/${id}/logout`);
    }

    deleteUser(id: string) {
        return this.request('DELETE', `/users/${id}`);
    }

    /** Keycloak separa nombres y apellidos: se reparte el nombre completo en dos mitades. */
    private toRepresentation(input: Partial<KeycloakUserInput>) {
        const rep: Record<string, unknown> = {};
        if (input.username !== undefined) rep.username = input.username;
        if (input.email !== undefined) rep.email = input.email;
        if (input.enabled !== undefined) rep.enabled = input.enabled;
        if (input.fullName !== undefined) {
            const words = input.fullName.trim().split(/\s+/);
            const half = Math.ceil(words.length / 2);
            rep.firstName = words.slice(0, half).join(' ');
            rep.lastName = words.length > 1 ? words.slice(half).join(' ') : words[0];
        }
        return rep;
    }

    private async request<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
        const res = await this.raw(method, path, body);
        const text = await res.text();
        return (text ? JSON.parse(text) : undefined) as T;
    }

    private async raw(method: string, path: string, body?: unknown, retry = true): Promise<Response> {
        let res: Response;
        try {
            res = await fetch(`${this.baseUrl}/admin/realms/${this.realm}${path}`, {
                method,
                headers: { authorization: `Bearer ${await this.accessToken()}`, ...(body ? { 'content-type': 'application/json' } : {}) },
                body: body ? JSON.stringify(body) : undefined,
            });
        } catch (error) {
            this.logger.error(`Keycloak no disponible: ${(error as Error).message}`);
            throw new RpcBaseException(SecurityErrors.IDP_UNAVAILABLE, HttpStatus.SERVICE_UNAVAILABLE);
        }
        if (res.status === 401 && retry) {
            this.token = null;
            return this.raw(method, path, body, false);
        }
        if (res.ok) return res;

        const detail = await res.json().catch(() => ({}) as Record<string, string>);
        const kcMessage: string = detail.errorMessage || detail.error_description || detail.error || '';
        this.logger.warn(`Keycloak ${method} ${path} → ${res.status} ${kcMessage}`);
        const translated = KC_MESSAGES.find(([re]) => re.test(kcMessage))?.[1];
        if (res.status === 409) throw new RpcConflictException(translated ?? SecurityErrors.USER_EXISTS);
        if (res.status === 400) throw new RpcBadRequestException(translated ?? `${SecurityErrors.IDP_REJECTED}: ${kcMessage}`);
        throw new RpcBaseException(SecurityErrors.IDP_REJECTED, HttpStatus.BAD_GATEWAY);
    }

    private async accessToken(): Promise<string> {
        if (this.token && this.token.expiresAt > Date.now() + 10_000) return this.token.value;
        const res = await fetch(`${this.baseUrl}/realms/${this.realm}/protocol/openid-connect/token`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: this.config.get<string>('KEYCLOAK_ADMIN_CLIENT_ID'),
                client_secret: this.config.get<string>('KEYCLOAK_ADMIN_CLIENT_SECRET'),
            }),
        });
        if (!res.ok) throw new RpcBaseException(SecurityErrors.IDP_UNAVAILABLE, HttpStatus.SERVICE_UNAVAILABLE);
        const data = (await res.json()) as { access_token: string; expires_in: number };
        this.token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
        return this.token.value;
    }
}
