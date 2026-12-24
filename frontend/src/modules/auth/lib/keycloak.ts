import Keycloak from 'keycloak-js';

import { KEYCLOAK } from '@/shared/config/env';

import { ensureWebCrypto } from './insecure-context-crypto';

let instance: Keycloak | null = null;
let ready: Promise<boolean> | null = null;

function client() {
  ensureWebCrypto();
  instance ??= new Keycloak({ ...KEYCLOAK, url: new URL(KEYCLOAK.url, origin()).href.replace(/\/$/, '') });
  return instance;
}

const origin = () => window.location.origin;

/**
 * Inicializa Keycloak una sola vez por carga de página (React puede montar dos veces en desarrollo).
 * `login-required`: sin sesión de Keycloak, redirige a su página de inicio de sesión (SEG-01).
 */
export function initKeycloak(): Promise<boolean> {
  ready ??= client().init({ onLoad: 'login-required', pkceMethod: 'S256', checkLoginIframe: false, redirectUri: window.location.href });
  return ready;
}

/** Token vigente; lo renueva si vence en menos de 30 s. Si la sesión expiró, vuelve al login. */
export async function freshToken(): Promise<string | null> {
  const kc = client();
  if (!kc.authenticated) return null;
  try {
    await kc.updateToken(30);
    return kc.token ?? null;
  } catch {
    await kc.login({ redirectUri: window.location.href });
    return null;
  }
}

export const keycloakSessionId = () => client().sessionId ?? null;

export const logout = () => client().logout({ redirectUri: `${origin()}/login` });

/** SEG-03: acción de Keycloak para cambiar la contraseña; vuelve a la misma página. */
export const changePassword = () => client().login({ action: 'UPDATE_PASSWORD', redirectUri: window.location.href });
