# Arquitectura SGIT-MSP

## Backend (NestJS 11, estructura tipo `mpi-api`)

Cada servicio es un proyecto NestJS independiente (su propio `package.json`, `tsconfig`, `Dockerfile`, `.env` y
`node_modules`); no hay monorepo ni librería compartida.

```
backend/
├─ api-gateway/           HTTP (Fastify) · JWT + permisos · JSend · Swagger
│  ├─ src/{main.ts, app.module.ts, modules/<dominio>/{controllers,dto,services}}
│  └─ lib/                utilidades propias del servicio (alias `lib/*`)
├─ ms-security/           usuarios, perfiles, permisos, unidades asignadas; sincroniza cuentas con Keycloak
├─ ms-organization/       jerarquía MSP → PC/DP → OT → establecimiento, contextos por tipo
├─ ms-catalog/            catálogos institucionales/tecnológicos, solicitudes (RN-12)
├─ ms-inventory/          inventarios versionados, contextos INV-01…08, revisión, traslados,
│                         carga masiva, consultas/exportación
├─ ms-audit/              bitácora append-only (eventos fire-and-forget)
│  ├─ src/{main.ts, app.module.ts, application/{controllers,services,helpers},
│  │       domain/{interfaces,models}, infrastructure/{config,dbal,errors,...}}
│  ├─ lib/{config,modules/{proxy,audit},shared/{constants,errors,helpers,...}}
│  └─ package.json · nest-cli.json · tsconfig*.json · Dockerfile · .env.example
├─ db-init/  keycloak/    inicialización de PostgreSQL y realm de Keycloak
├─ keycloak-config.sh     ajusta el realm a las URL del .env en cada `up`
└─ docker-compose.yml · docker-compose.dev.yml (solo infraestructura, para desarrollo) · pm2.json
```

`lib/` de cada servicio contiene solo la parte de lo que antes era `libs/core` que ese servicio usa (proxy TCP y sus
patrones, errores RPC, constantes de dominio, helpers, logging pino); se podó con Knip. Ejemplo: `ms-audit` solo conoce
`AuditPattern` y no tiene cliente TCP, porque no llama a nadie. Al cambiar un contrato compartido (patrones TCP,
permisos, definiciones de contextos) hay que replicarlo en el `lib/` de cada servicio que lo usa, y
`npm run resolve:audit` (Knip) debe quedar sin hallazgos en `lib/`. La regla `enumMembers` de Knip está desactivada: los miembros de enums que se validan por reflexión (`@IsEnum`, `ParseEnumPipe`, `Object.values`) parecen no usados y podarlos rompe la validación en tiempo de ejecución.

Decisiones:
- **NestJS 11** (CommonJS): NestJS 12 es solo ESM y rompe parte del ecosistema usado.
- **PostgreSQL 17**, una base `sgit` con un esquema por microservicio; referencias entre esquemas solo por UUID.
- **Identidad en Keycloak** (OIDC, realm `sgit`), modelo mixto:
  - Keycloak: credenciales, login (SEG-01), recuperación por correo (SEG-02), cambio de contraseña y contraseña temporal
    (SEG-03), política de contraseñas, bloqueo por intentos fallidos, eventos de login.
  - SGIT (ms-security): perfil, permisos por acción (ADM-02), unidades asignadas (ADM-03), estado activo/inactivo.
  - Cliente `sgit-web`: público, Authorization Code + PKCE (S256); agrega la audiencia `sgit-api` al access token.
  - Cliente `sgit-backend`: confidencial con service account (`manage-users`); ms-security lo usa para crear, editar,
    desactivar (y cerrar sesiones) y asignar contraseñas temporales.
  - El gateway valida firma (JWKS), emisor, audiencia y vigencia del token y pide a ms-security el usuario SGIT
    (`SEC_RESOLVE_IDENTITY`), con caché de `IDENTITY_CACHE_SECONDS` que se vacía al cambiar usuarios, permisos o unidades.
  - Vinculación por `keycloak_id`; un usuario SGIT previo se vincula en su primer ingreso por usuario o correo.
- **Concurrencia (RN-14)**: cada escritura del borrador envía `rowVersion`; el servidor rechaza con 409 si cambió.
- **Contrato de formularios**: las definiciones de contextos (`FieldSpec`, preguntas, columnas Excel) viven en
  `lib/shared/constants` (copia en cada servicio) y se exponen en `GET /inventories/contexts`; el frontend genera los formularios a partir de ellas.
- **Datos sensibles (RN-15)**: se enmascaran en lectura y se omiten en exportación sin el permiso correspondiente.

## Frontend (Next.js 16, *screaming architecture*)

```
frontend/src/
├─ app/                     rutas delgadas: solo componen módulos
│  ├─ (publico)/            login, recuperar-clave, restablecer-clave
│  └─ (sistema)/            área autenticada (menú institucional de 9 opciones)
├─ modules/                 un módulo por capacidad del negocio
│  ├─ auth/                 SEG-01/02/03, sesión, permisos efectivos
│  ├─ dashboard/            INI-01
│  ├─ organizational-units/ ORG-01, selector de unidades
│  ├─ catalogs/             listas controladas reutilizables
│  ├─ inventories/          INV-00…INV-09 (formularios dinámicos, agrupado, LAN, enlaces)
│  ├─ reviews/              REV-01/02
│  ├─ bulk-import/          IMP-01/02
│  ├─ transfers/            TRA-01/02
│  ├─ reports/              CON-01, REP-01
│  ├─ audit/                HIS-01, AUD-01
│  └─ administration/       ADM-01…05
│     └─ cada módulo: components/ hooks/ services/ types/ utils/ + index.ts (API pública)
├─ shared/                  sin lógica de negocio: UI, cliente HTTP, hooks, dominio común
```

Reglas:
- Un módulo solo importa de otro a través de su `index.ts`; `shared/` no importa de `modules/`.
- Todo acceso a la API pasa por `shared/lib/http.ts` (Bearer, desenvuelve JSend, `ApiError`).
- La sesión la maneja `keycloak-js` en memoria (`modules/auth/lib/keycloak.ts`), con renovación del token antes de cada
  petición; `shared/lib/access-token.ts` desacopla al cliente HTTP de Keycloak. Las páginas autenticadas exportan
  `instant = false` porque dependen de la sesión resuelta en el navegador.

## Entrada única (Docker)

`frontend/proxy` (Nginx) es el único puerto abierto a la red y reparte por ruta: `/sgit/api` y `/docs` al gateway, `/auth` a
Keycloak y el resto al frontend. Ninguna dirección pública se configura:

- El frontend llama a la API y a Keycloak en su mismo origen.
- Keycloak arma sus enlaces con los `X-Forwarded-*` del proxy (`KC_HOSTNAME_STRICT=false`), y los *redirect URIs* de
  `sgit-web` son relativos (`/*`): solo se puede volver al origen con el que se entró.
- El gateway no fija el emisor: valida la firma con las claves de nuestro Keycloak, la audiencia, la vigencia y que el
  emisor termine en `/realms/sgit`. Si se define `KEYCLOAK_ISSUER` (desarrollo), exige ese valor exacto.

Consecuencia a revisar al configurar un SMTP real: los enlaces de los correos usan el `Host` de la petición. El proxy con
HTTPS debe aceptar solo el dominio institucional, para que nadie pueda pedir un correo con un enlace a otro sitio.

En desarrollo no hay proxy y cada pieza usa su puerto.

## Mapa de pantallas

| Código | Ruta | Módulo |
|---|---|---|
| SEG-01/02/03 | `/login` → Keycloak (ingreso, "¿Olvidó su contraseña?", cambio con "Cambiar clave") | auth |
| INI-01 | `/inicio` | dashboard |
| ORG-01 | `/unidades` | organizational-units |
| INV-00 | `/inventarios`, `/inventarios/[unitId]` | inventories |
| INV-01…08, INV-09 | `/inventarios/[unitId]/[context]` | inventories |
| REV-01/02 | `/revision`, `/revision/[versionId]` | reviews |
| IMP-01/02 | `/carga-masiva` | bulk-import |
| TRA-01/02 | `/traslados` | transfers |
| CON-01 / REP-01 | `/consultas` | reports |
| HIS-01 / AUD-01 | `/historial`, `/historial/versiones/[versionId]` | audit |
| ADM-01…05 | `/administracion/{usuarios,perfiles,catalogos,contextos}` | administration |

## Pendientes conocidos
- Producción: Keycloak en modo `start` con HTTPS, `KC_HOSTNAME` real, SMTP institucional y secreto de `sgit-backend` propio.
- Los eventos de login de Keycloak (éxitos, fallos, bloqueos) quedan en Keycloak; SGIT audita el ingreso al sistema
  (`LOGIN`) y la administración de usuarios. Falta, si se requiere, volcar esos eventos a la bitácora AUD-01.
- Carga del catálogo oficial de unidades (unicódigos): no fue provisto; no se inventan nombres ni códigos.
