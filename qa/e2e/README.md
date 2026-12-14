# SGIT-MSP · Validación E2E de casos de uso

Suite en TypeScript que comprueba los casos de uso de `SGIT-MSP_V1.0.pdf` contra el sistema en ejecución: Keycloak real, el API Gateway y los microservicios. No usa mocks.

- **Login real.** Usa Authorization Code + PKCE con el cliente público `sgit-web`, igual que el frontend: formulario de Keycloak, cambio obligatorio de la contraseña temporal y canje del código.
- **Usuarios QA, uno por perfil.** Son `qa-admin`, `qa-supervisor`, `qa-registrador`, `qa-registrador-destino`, `qa-consulta` y `qa-consulta-sin-unidades`. La primera ejecución los crea; el administrador QA se crea por TCP en ms-security y el resto por la API (ADM-01). Las contraseñas se generan y quedan en `.qa-users.json`, con permisos 600 e ignorado por git. Nunca se imprimen.
- **Datos aislados.** Cada ejecución crea dos establecimientos `[QA] … <RUN>` bajo la Oficina Técnica demo y usa códigos `QA-<RUN>-…`, de modo que las corridas son independientes. No modifica el usuario `admin`.
- **Configuración global.** Lo que la suite cambia de forma global (permisos de Consulta en ADM-02 y contexto RED_LAN en ADM-05) lo restaura dentro de un `finally`.

## Requisitos

- Node.js ≥ 24, que ejecuta TypeScript de forma nativa.
- El stack levantado (`cd backend && docker compose up -d`) con `SEED_DEMO_DATA=true`.
- Mailpit en `http://localhost:8026` para SEG-02.

## Uso

```bash
npm install
npm test
```

Salida: una línea por caso (✅ cumple · 🟡 cumple con brecha documentada · ❌ falla) y el informe `reports/resultado-e2e.md`. El código de salida es 1 si algún caso falla.

Variables opcionales: `QA_API_URL`, `QA_KEYCLOAK_URL`, `QA_FRONTEND_URL`, `QA_MAILPIT_URL`, `QA_MS_SECURITY_HOST`, `QA_MS_SECURITY_PORT` y `QA_USERS_FILE` (ver `src/config.ts`).

## Cobertura

| Archivo | Casos |
|---|---|
| `src/cases/seguridad-admin.ts` | SEG-01/02/03, ADM-01/02/03/05, ORG-01, INI-01 |
| `src/cases/inventario.ts` | INV-00…09, RN-01/04/06/07/08/14/15, REV-01/02, IMP-01/02, HIS-01 |
| `src/cases/traslados-consultas.ts` | TRA-01/02, CON-01, REP-01, AUD-01, ADM-04, RN-05/13, §04 seguridad |

Las brechas conocidas (🟡) se declaran en el propio caso con `t.brecha(...)` y se detallan en `docs/analisis-funcional.md` §0 y §5.
