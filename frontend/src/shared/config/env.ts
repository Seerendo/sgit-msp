/**
 * Por defecto, rutas del mismo origen: el proxy (frontend/proxy) las reparte a la API y a Keycloak.
 * Las NEXT_PUBLIC_* solo se usan en desarrollo, donde cada uno está en su puerto (ver .env.example).
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '/sgit/api/v1').replace(/\/$/, '');

export const KEYCLOAK = {
  url: (process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? '/auth').replace(/\/$/, ''),
  realm: process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? 'sgit',
  clientId: process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ?? 'sgit-web',
};
