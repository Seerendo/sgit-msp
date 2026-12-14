import { config } from '../config.ts';
import { login, refresh, type Tokens } from './keycloak.ts';

export interface ApiResponse<T = any> {
    status: number;
    body: any;
    data: T;
}

/** Cliente de la API del gateway autenticado como un usuario (renueva el token solo). */
export class ApiClient {
    readonly username: string;
    private tokens: Tokens;

    private constructor(username: string, tokens: Tokens) {
        this.username = username;
        this.tokens = tokens;
    }

    static async as(username: string, password: string): Promise<ApiClient> {
        const r = await login(username, password);
        if (!r.tokens) throw new Error(`No se pudo iniciar sesión como ${username}`);
        return new ApiClient(username, r.tokens);
    }

    static fromTokens(username: string, tokens: Tokens) {
        return new ApiClient(username, tokens);
    }

    get accessToken() {
        return this.tokens.accessToken;
    }

    private async token() {
        if (this.tokens.expiresAt - Date.now() < 30_000) this.tokens = await refresh(this.tokens);
        return this.tokens.accessToken;
    }

    async request<T = any>(method: string, path: string, body?: unknown, query?: Record<string, any>): Promise<ApiResponse<T>> {
        const url = new URL(`${config.apiUrl}${path}`);
        for (const [k, v] of Object.entries(query ?? {})) {
            if (v === undefined) continue;
            if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, String(x)));
            else url.searchParams.set(k, String(v));
        }
        const res = await fetch(url, {
            method,
            headers: { authorization: `Bearer ${await this.token()}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const text = await res.text();
        let json: any;
        try {
            json = text ? JSON.parse(text) : undefined;
        } catch {
            json = text;
        }
        return { status: res.status, body: json, data: json?.data as T };
    }

    get = <T = any>(path: string, query?: Record<string, any>) => this.request<T>('GET', path, undefined, query);
    post = <T = any>(path: string, body?: unknown) => this.request<T>('POST', path, body ?? {});
    put = <T = any>(path: string, body?: unknown) => this.request<T>('PUT', path, body ?? {});
    patch = <T = any>(path: string, body?: unknown) => this.request<T>('PATCH', path, body ?? {});
}

/** Petición sin token (para comprobar que la API exige autenticación). */
export async function anonymous(method: string, path: string): Promise<number> {
    return (await fetch(`${config.apiUrl}${path}`, { method })).status;
}

/** Reintenta una consulta hasta que cumpla la condición (la auditoría se registra de forma asíncrona). */
export async function eventually<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 10, delayMs = 500): Promise<T> {
    let last = await fn();
    for (let i = 1; i < tries && !ok(last); i++) {
        await new Promise((r) => setTimeout(r, delayMs));
        last = await fn();
    }
    return last;
}
