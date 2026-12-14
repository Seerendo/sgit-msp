export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/sgit/api').replace(/\/$/, '');

export const KEYCLOAK = {
  url: (process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? 'http://localhost:8180').replace(/\/$/, ''),
  realm: process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? 'sgit',
  clientId: process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ?? 'sgit-web',
};
