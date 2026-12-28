import { fileURLToPath } from 'node:url';

/** Configuración de la suite. Todo se puede sobrescribir por variables de entorno. */
const env = (key: string, fallback: string) => process.env[key] ?? fallback;

export const config = {
    apiUrl: env('QA_API_URL', 'http://localhost:4000/sgit/api/v1'),
    keycloakUrl: env('QA_KEYCLOAK_URL', 'http://localhost:4000/auth'),
    realm: env('QA_KEYCLOAK_REALM', 'sgit'),
    clientId: env('QA_KEYCLOAK_CLIENT_ID', 'sgit-web'),
    frontendUrl: env('QA_FRONTEND_URL', 'http://localhost:4000'),
    mailpitUrl: env('QA_MAILPIT_URL', 'http://localhost:8026'),
    /** ms-security por TCP: solo para crear el administrador de QA la primera vez (no hay otro admin conocido). */
    securityHost: env('QA_MS_SECURITY_HOST', '127.0.0.1'),
    securityPort: Number(env('QA_MS_SECURITY_PORT', '30000')),
    /** Archivo local (ignorado por git) con las credenciales generadas de los usuarios QA. */
    usersFile: env('QA_USERS_FILE', fileURLToPath(new URL('../.qa-users.json', import.meta.url))),
    reportFile: env('QA_REPORT_FILE', fileURLToPath(new URL('../reports/resultado-e2e.md', import.meta.url))),
};
