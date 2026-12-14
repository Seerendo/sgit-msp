import { createHash, randomBytes } from 'node:crypto';

import { config } from '../config.ts';

/**
 * Inicio de sesión real contra Keycloak con el cliente público sgit-web (Authorization Code + PKCE),
 * igual que el frontend: formulario de login, acción requerida UPDATE_PASSWORD si la contraseña es temporal
 * y canje del código por tokens. No requiere habilitar "direct access grants".
 */

class CookieJar {
    private readonly cookies = new Map<string, string>();
    store(res: Response) {
        for (const c of res.headers.getSetCookie()) {
            const [pair] = c.split(';');
            const i = pair.indexOf('=');
            this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1));
        }
    }
    header() {
        return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    }
}

const b64url = (b: Buffer) => b.toString('base64url');
const decodeHtml = (s: string) => s.replace(/&amp;/g, '&').replace(/&#x2F;/g, '/').replace(/&#61;/g, '=');

function formAction(html: string): string | null {
    const m = html.match(/<form[^>]*action="([^"]+)"/);
    return m ? decodeHtml(m[1]) : null;
}

/** Texto visible de los mensajes de error/aviso de Keycloak (para verificar mensajes genéricos). */
export function feedbackText(html: string): string {
    const re = /<(\w+)[^>]*class="[^"]*(?:kc-feedback-text|input-error|pf-m-error|pf-m-danger|alert-error|alert-success|alert-info|alert-warning)[^"]*"[^>]*>([\s\S]*?)<\/\1>/g;
    const texts = new Set<string>();
    for (const m of html.matchAll(re)) {
        const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (text) texts.add(text);
    }
    return [...texts].sort().join(' | ');
}

export interface Tokens {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
}

export interface LoginResult {
    tokens?: Tokens;
    /** HTML de la última página cuando no se obtuvo código (credenciales inválidas, política, etc.). */
    page?: string;
    requiredPasswordUpdate: boolean;
}

const realmUrl = () => `${config.keycloakUrl}/realms/${config.realm}`;

async function follow(jar: CookieJar, url: string, init: RequestInit = {}): Promise<{ res: Response; body: string; location?: string }> {
    const res = await fetch(url, { ...init, redirect: 'manual', headers: { ...(init.headers ?? {}), cookie: jar.header() } });
    jar.store(res);
    const location = res.headers.get('location') ?? undefined;
    const body = location ? '' : await res.text();
    return { res, body, location };
}

/**
 * Inicia sesión. Si Keycloak pide cambiar la contraseña temporal y se entrega `newPassword`, la cambia.
 */
export async function login(username: string, password: string, newPassword?: string): Promise<LoginResult> {
    const jar = new CookieJar();
    const verifier = b64url(randomBytes(48));
    const challenge = b64url(createHash('sha256').update(verifier).digest());
    const redirectUri = `${config.frontendUrl}/`;
    const authUrl =
        `${realmUrl()}/protocol/openid-connect/auth?client_id=${config.clientId}&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=code&response_mode=query&scope=openid&code_challenge=${challenge}&code_challenge_method=S256&state=${b64url(randomBytes(8))}`;

    let step = await follow(jar, authUrl);
    const action = formAction(step.body);
    if (!action) throw new Error('No se encontró el formulario de login de Keycloak');
    step = await follow(jar, action, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ username, password, credentialId: '' }),
    });

    // Keycloak puede redirigir a sus propias páginas (acciones requeridas) antes de volver al cliente
    while (step.location && step.location.startsWith(config.keycloakUrl)) step = await follow(jar, step.location);

    let requiredPasswordUpdate = false;
    if (!step.location && /password-new/.test(step.body)) {
        requiredPasswordUpdate = true;
        if (!newPassword) return { page: step.body, requiredPasswordUpdate };
        const updateAction = formAction(step.body)!;
        step = await follow(jar, updateAction, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ 'password-new': newPassword, 'password-confirm': newPassword }),
        });
        while (step.location && step.location.startsWith(config.keycloakUrl)) step = await follow(jar, step.location);
    }
    if (!step.location) return { page: step.body, requiredPasswordUpdate };

    const code = new URL(step.location).searchParams.get('code');
    if (!code) return { page: step.location, requiredPasswordUpdate };
    const tokenRes = await fetch(`${realmUrl()}/protocol/openid-connect/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', client_id: config.clientId, code, redirect_uri: redirectUri, code_verifier: verifier }),
    });
    if (!tokenRes.ok) throw new Error(`Canje de código falló: ${tokenRes.status} ${await tokenRes.text()}`);
    return { tokens: toTokens(await tokenRes.json()), requiredPasswordUpdate };
}

export async function refresh(tokens: Tokens): Promise<Tokens> {
    const res = await fetch(`${realmUrl()}/protocol/openid-connect/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', client_id: config.clientId, refresh_token: tokens.refreshToken }),
    });
    if (!res.ok) throw new Error(`Renovación de token falló: ${res.status}`);
    return toTokens(await res.json());
}

function toTokens(json: any): Tokens {
    return { accessToken: json.access_token, refreshToken: json.refresh_token, expiresAt: Date.now() + json.expires_in * 1000 };
}

/** Página de "¿Has olvidado tu contraseña?" (SEG-02): envía el formulario y devuelve el HTML resultante. */
export async function requestPasswordReset(usernameOrEmail: string): Promise<string> {
    const jar = new CookieJar();
    const authUrl = `${realmUrl()}/protocol/openid-connect/auth?client_id=${config.clientId}&redirect_uri=${encodeURIComponent(`${config.frontendUrl}/`)}&response_type=code&scope=openid&code_challenge=${b64url(randomBytes(32))}&code_challenge_method=S256`;
    const first = await follow(jar, authUrl);
    const resetHref = first.body.match(/href="([^"]*login-actions\/reset-credentials[^"]*)"/)?.[1];
    if (!resetHref) throw new Error('El login no ofrece "¿Has olvidado tu contraseña?"');
    let step = await follow(jar, new URL(decodeHtml(resetHref), config.keycloakUrl).toString());
    const action = formAction(step.body)!;
    step = await follow(jar, action, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ username: usernameOrEmail }),
    });
    if (step.location) step = await follow(jar, new URL(step.location, config.keycloakUrl).toString());
    return step.body;
}
