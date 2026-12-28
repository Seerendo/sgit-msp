import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { config } from '../config.ts';
import { ApiClient } from './api.ts';
import { feedbackText, login } from './keycloak.ts';
import { sendTcp } from './nest-tcp.ts';

/**
 * Usuarios de QA (uno por perfil del PDF §02). Las contraseñas se generan aquí y se guardan en
 * `.qa-users.json` (ignorado por git) para reutilizarlas entre ejecuciones; nunca se imprimen.
 */
export type QaRole = 'admin' | 'supervisor' | 'registrador' | 'registradorDestino' | 'consulta' | 'consultaSinUnidades';

interface QaUser {
    username: string;
    fullName: string;
    email: string;
    profile: 'ADMIN' | 'SUPERVISOR' | 'REGISTRADOR' | 'CONSULTA';
    password: string;
    ready: boolean;
}

const DEFS: Record<QaRole, Omit<QaUser, 'password' | 'ready'>> = {
    admin: { username: 'qa-admin', fullName: 'QA Administrador', email: 'qa-admin@sgit.test', profile: 'ADMIN' },
    supervisor: { username: 'qa-supervisor', fullName: 'QA Supervisor', email: 'qa-supervisor@sgit.test', profile: 'SUPERVISOR' },
    registrador: { username: 'qa-registrador', fullName: 'QA Registrador', email: 'qa-registrador@sgit.test', profile: 'REGISTRADOR' },
    registradorDestino: { username: 'qa-registrador-destino', fullName: 'QA Registrador Destino', email: 'qa-reg-destino@sgit.test', profile: 'REGISTRADOR' },
    consulta: { username: 'qa-consulta', fullName: 'QA Consulta', email: 'qa-consulta@sgit.test', profile: 'CONSULTA' },
    consultaSinUnidades: { username: 'qa-consulta-sin-unidades', fullName: 'QA Consulta sin unidades', email: 'qa-sin-unidades@sgit.test', profile: 'CONSULTA' },
};

/** Contraseña que cumple la política (10+, mayúscula, minúscula, número, símbolo). */
export const strongPassword = () => `Qa.${randomBytes(9).toString('base64url')}9a!`;

function load(): Record<QaRole, QaUser> {
    if (existsSync(config.usersFile)) return JSON.parse(readFileSync(config.usersFile, 'utf8'));
    const users = Object.fromEntries(Object.entries(DEFS).map(([role, d]) => [role, { ...d, password: strongPassword(), ready: false }])) as Record<QaRole, QaUser>;
    save(users);
    return users;
}

function save(users: Record<QaRole, QaUser>) {
    writeFileSync(config.usersFile, JSON.stringify(users, null, 2), { mode: 0o600 });
}

const BOOTSTRAP_ACTOR = { sub: randomUUID(), username: 'qa-bootstrap', fullName: 'QA bootstrap', profile: 'ADMIN', permissions: [], unitIds: [] };

/** Primer ingreso: la cuenta nace con contraseña temporal y Keycloak exige cambiarla (SEG-03). */
async function firstLogin(u: QaUser, temporary: string) {
    const r = await login(u.username, temporary, u.password);
    if (!r.tokens) throw new Error(`Primer ingreso de ${u.username} falló: ${feedbackText(r.page ?? '') || (r.page ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 600)}`);
    u.ready = true;
}

export interface QaSession {
    users: Record<QaRole, QaUser>;
    clients: Record<QaRole, ApiClient>;
    ids: Record<QaRole, string>;
    profileIds: Record<string, string>;
}

// Sobre de los mensajes TCP de los microservicios: { requestId, body, user }
const bootstrapRequestId = (): string => `qa-bootstrap-${randomUUID()}`;

export async function ensureUsers(): Promise<QaSession> {
    const users = load();
    const profiles: any[] = await sendTcp(config.securityHost, config.securityPort, 'LIST_PROFILES', { requestId: bootstrapRequestId(), body: {}, user: BOOTSTRAP_ACTOR });
    const profileIds = Object.fromEntries(profiles.map((p) => [p.code, p.id]));

    // 1) Administrador de QA: directamente en ms-security (no hay otro administrador con credenciales conocidas).
    const admin = users.admin;
    if (!admin.ready) {
        const temporary = strongPassword();
        const page: any = await sendTcp(config.securityHost, config.securityPort, 'LIST_USERS', { requestId: bootstrapRequestId(), body: { page: 1, size: 10, search: admin.username }, user: BOOTSTRAP_ACTOR });
        const existing = (page?.items ?? []).find((x: any) => x.username === admin.username);
        if (existing) {
            await sendTcp(config.securityHost, config.securityPort, 'UPDATE_USER', { requestId: bootstrapRequestId(), body: { id: existing.id, password: temporary, active: true }, user: BOOTSTRAP_ACTOR });
        } else {
            await sendTcp(config.securityHost, config.securityPort, 'CREATE_USER', {
                requestId: bootstrapRequestId(),
                body: { username: admin.username, fullName: admin.fullName, email: admin.email, profileId: profileIds.ADMIN, active: true, password: temporary },
                user: BOOTSTRAP_ACTOR,
            });
        }
        await firstLogin(admin, temporary);
        save(users);
    }
    const adminClient = await ApiClient.as(admin.username, admin.password);

    // 2) Resto de perfiles por la API (ADM-01), como lo haría el administrador.
    const ids = {} as Record<QaRole, string>;
    const all = (await adminClient.get('/admin/users', { page: 1, size: 100, search: 'qa-' })).data;
    const list: any[] = all?.items ?? all ?? [];
    for (const role of Object.keys(DEFS) as QaRole[]) {
        const u = users[role];
        const found = list.find((x) => x.username === u.username);
        if (found) ids[role] = found.id;
        if (u.ready) continue;
        const temporary = strongPassword();
        if (found) {
            await adminClient.patch(`/admin/users/${found.id}`, { password: temporary, active: true });
        } else {
            const r = await adminClient.post('/admin/users', { username: u.username, fullName: u.fullName, email: u.email, profileId: profileIds[u.profile], password: temporary });
            if (r.status >= 300) throw new Error(`ADM-01 alta de ${u.username}: ${r.status} ${JSON.stringify(r.body)}`);
            ids[role] = r.data.id;
        }
        await firstLogin(u, temporary);
        save(users);
    }

    const clients = { admin: adminClient } as Record<QaRole, ApiClient>;
    for (const role of Object.keys(DEFS) as QaRole[]) if (role !== 'admin') clients[role] = await ApiClient.as(users[role].username, users[role].password);
    return { users, clients, ids, profileIds };
}
