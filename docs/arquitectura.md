# Arquitectura SGIT-MSP

## Backend (NestJS 12, capas hexagonales por microservicio)

Cada servicio es un proyecto NestJS independiente (su propio `package.json`, `tsconfig`, `Dockerfile`, `.env` y
`node_modules`); no hay monorepo, librería compartida ni importaciones entre microservicios. La configuración de
Prettier, ESLint y Knip es la misma en todos. Sigue las skills de `portal-vacunas/skills`.

```
backend/
├─ api-gateway/           HTTP (Fastify) · JWT + permisos · JSend · Scalar en /docs  (puerto 3000)
│  ├─ src/{main.ts, app.module.ts, modules/<recurso>/{controllers,dto,services}}
│  └─ lib/{proxy,responses,logging,context,shared}
├─ ms-security/           usuarios, perfiles, permisos, unidades asignadas; Keycloak    (30000)
├─ ms-organization/       jerarquía MSP → PC/DP → OT → establecimiento, contextos       (30001)
├─ ms-catalog/            catálogos institucionales/tecnológicos, solicitudes (RN-12)   (30002)
├─ ms-inventory/          inventarios versionados, revisión, traslados, carga masiva,   (30003)
│                         consultas y exportación
├─ ms-audit/              bitácora append-only (eventos fire-and-forget)                (30004)
│  ├─ src/domain/{constants,interfaces,services}        reglas puras: sin Nest, sin lib, sin TypeORM
│  ├─ src/application/{controllers,dtos,mappers,services}  casos de uso; dependen de puertos del dominio
│  ├─ src/infrastructure/{dal,proxy,config,...}         adaptadores (TypeORM, clientes TCP, exceljs, Keycloak)
│  └─ lib/{errors,logging,validation,dto}               catálogo de errores, pino, pipe de validación RPC
├─ db-init/               esquemas y tablas (03-tables.sql) · keycloak/  realm
├─ keycloak-config.sh     ajusta el realm a cualquier dirección en cada `up`
└─ docker-compose.yml     incluye el de cada servicio · docker-compose.dev.yml (solo infraestructura) · pm2.json
```

Decisiones:
- **Contrato TCP**: patrones `VERBO_RECURSO` (`LIST_TRANSFERS`, `CREATE_APPROVAL`, `GET_AUTH_USER`…) con el sobre
  `{ requestId, body, user }`. El `requestId` lo genera el gateway (o toma un `x-request-id` válido) y aparece en
  todos los logs; `user` es el usuario SGIT autenticado.
- **Errores**: cada microservicio tiene su catálogo (`lib/errors/error-message.enum.ts`) y responde
  `RpcBaseException { message, httpStatus, cause, data }`. El gateway lo traduce a JSend y pasa `data` en los 4xx:
  validaciones (400), `currentRowVersion` (409, RN-14), contextos pendientes del envío (422), códigos duplicados.
- **Puertos y adaptadores**: el dominio declara interfaces con un token `Symbol`; `InfrastructureModule` (global) los
  enlaza con sus implementaciones. Las pruebas unitarias del dominio y de los casos de uso no necesitan base de datos.
- **Logs**: nestjs-pino con enmascarado de secretos y datos personales (`lib/logging/mask.ts`) y un logger de
  TypeORM que no escribe parámetros de las consultas.
- **PostgreSQL 17**, una base `sgit` con un esquema por microservicio; referencias entre esquemas solo por UUID.
  `synchronize` está desactivado: el esquema se crea con `backend/db-init/03-tables.sql` y cada cambio se versiona
  como un script SQL nuevo en `db-init/`.
- **Identidad en Keycloak** (OIDC, realm `sgit`), modelo mixto:
  - Keycloak: credenciales, login (SEG-01), recuperación por correo (SEG-02), cambio de contraseña y contraseña temporal
    (SEG-03), política de contraseñas, bloqueo por intentos fallidos, eventos de login.
  - SGIT (ms-security): perfil, permisos por acción (ADM-02), unidades asignadas (ADM-03), estado activo/inactivo.
  - Cliente `sgit-web`: público, Authorization Code + PKCE (S256); agrega la audiencia `sgit-api` al access token.
  - Cliente `sgit-backend`: confidencial con service account (`manage-users`); ms-security lo usa para crear, editar,
    desactivar (y cerrar sesiones) y asignar contraseñas temporales.
  - El gateway valida firma (JWKS), emisor, audiencia y vigencia del token y pide a ms-security el usuario SGIT
    (`GET_AUTH_USER`), con caché de `IDENTITY_CACHE_SECONDS` que se vacía al cambiar usuarios, permisos o unidades.
  - Vinculación por `keycloak_id`; un usuario SGIT previo se vincula en su primer ingreso por usuario o correo.
- **Versionado**: todas las rutas llevan versión en la URI (`/sgit/api/v1/...`, `@Version('1')` en cada endpoint).
- **Desviaciones conscientes de las skills** (para no romper al frontend): forma de
  página `{ items, page, size, totalCount, totalPages }`; cuerpo de hasta 15 MB (carga masiva en base64); el gateway
  valida contra ms-organization las unidades que se asignan a un usuario (ADM-03) antes de llamar a ms-security.
- **Concurrencia (RN-14)**: cada escritura del borrador envía `rowVersion`; el servidor rechaza con 409 si cambió.
- **Contrato de formularios**: las definiciones de contextos (`FieldSpec`, preguntas, columnas Excel) viven en
  `domain/constants` de ms-inventory (y su copia en el gateway para validar la entrada) y se exponen en `GET /inventories/contexts`; el frontend genera los formularios a partir de ellas.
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
