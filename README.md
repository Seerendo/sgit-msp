# SGIT-MSP — Sistema de Gestión de Inventarios Tecnológicos

Implementación del documento funcional `SGIT-MSP_V1.0.pdf` (Ministerio de Salud Pública).
`SGI-LevantamientoInformacion.xlsx` se usó solo como referencia de campos (columnas B–BL).

| Carpeta | Contenido |
|---|---|
| `backend/` | NestJS 11, un proyecto independiente por servicio (estructura tipo `mpi-api`): `api-gateway` (HTTP, Fastify) + 5 microservicios TCP, cada uno con su `src/` y `lib/` |
| `frontend/` | Next.js 16 (App Router) con arquitectura modular *screaming* |
| `docs/arquitectura.md` | Decisiones, estructura y mapa de pantallas ↔ módulos |
| `docs/analisis-funcional.md` | Opción por opción: PDF y Excel frente a lo implementado, brechas y prioridades |

## Contenido

1. [Qué se levanta](#1-qué-se-levanta)
2. [Desplegar todo en un servidor](#2-desplegar-todo-en-un-servidor)
3. [Primer ingreso](#3-primer-ingreso)
4. [Levantar por partes](#4-levantar-por-partes)
5. [Variables de entorno](#5-variables-de-entorno)
6. [Operación diaria](#6-operación-diaria)
7. [Respaldo y restauración](#7-respaldo-y-restauración)
8. [Usar HTTPS](#8-usar-https)
9. [Problemas frecuentes](#9-problemas-frecuentes)
10. [Desarrollo local](#10-desarrollo-local)

## 1. Qué se levanta

| Servicio de Compose | Contenedor | Puerto por defecto | Acceso | Función |
|---|---|---|---|---|
| `proxy` | `sgit-proxy` | **4000** | **Red** | Única entrada: reparte al frontend, a la API y a Keycloak |
| `frontend` | `sgit-frontend` | — | Interno | Interfaz web |
| `api-gateway` | `sgit-api-gateway` | 3000 | Solo el servidor | API HTTP: valida el token y reparte a los microservicios |
| `keycloak` | `sgit_keycloak` | 8180 | Solo el servidor | Inicio de sesión |
| `ms-security` | `sgit-ms-security` | 30000 | Solo el servidor | Usuarios, perfiles y permisos |
| `ms-organization` | `sgit-ms-organization` | 30001 | Solo el servidor | Unidades y contextos habilitados |
| `ms-catalog` | `sgit-ms-catalog` | 30002 | Solo el servidor | Catálogos |
| `ms-inventory` | `sgit-ms-inventory` | 30003 | Solo el servidor | Inventarios, revisión, traslados, reportes |
| `ms-audit` | `sgit-ms-audit` | 30004 | Solo el servidor | Bitácora de auditoría |
| `db` | `sgit_pgdb` | 54321 | Solo el servidor | PostgreSQL 17 (bases `sgit` y `keycloak`) |
| `mailpit` | `sgit_mailpit` | 8025 | Solo el servidor | Buzón de pruebas: recibe los correos de Keycloak |
| `keycloak-config` | `sgit_keycloak_config` | — | — | Tarea única: ajusta Keycloak y termina |

El navegador usa un solo puerto (`FRONTEND_PORT`):

| Dirección | A dónde va |
|---|---|
| `http://SERVIDOR:4000/` | Frontend |
| `http://SERVIDOR:4000/sgit/api/v1` | API (versión 1) |
| `http://SERVIDOR:4000/docs` | Documentación de la API (Scalar) |
| `http://SERVIDOR:4000/auth` | Keycloak: inicio de sesión y consola de administración |

"Solo el servidor" significa publicado en `127.0.0.1`. Los puertos TCP de los microservicios no piden autenticación:
no hay que abrirlos a la red.

## 2. Desplegar todo en un servidor

**Requisitos:** Git, Docker con Compose 2.24 o posterior (`docker compose version`) y salida a Internet para descargar
las imágenes y los paquetes de npm. Node no hace falta: todo se compila dentro de Docker. Funciona con o sin HTTPS.

**Paso 1. Descargar el proyecto**

```bash
git clone https://github.com/Seerendo/sgit-msp.git
cd sgit-msp
```

**Paso 2. Crear el archivo de configuración**

```bash
cp .env.example .env
```

**Paso 3. Completar `.env`.** No se configura ninguna dirección: el sistema usa la misma con la que se entra, sea IP o
dominio, con HTTP o HTTPS.

| Variable | Qué poner |
|---|---|
| `FRONTEND_PORT` | El puerto con el que se entra al sistema, si no es el 4000 |
| `DB_PASSWORD` | Contraseña propia para PostgreSQL |
| `KEYCLOAK_ADMIN_PASSWORD` | Contraseña propia para la consola de Keycloak |
| `KEYCLOAK_ADMIN_CLIENT_SECRET` | Un valor aleatorio: `openssl rand -hex 32` |
| `SEED_ADMIN_PASSWORD` | Contraseña temporal del primer administrador (10+ caracteres con mayúscula, minúscula, número y símbolo) |

Los valores de `.env.example` son públicos: hay que cambiarlos **antes del primer arranque**, porque las contraseñas de
PostgreSQL y de Keycloak se guardan al crear la base y después no se cambian desde `.env`.

**Paso 4. Abrir en el firewall** ese único puerto. Ejemplo con `ufw`:

```bash
sudo ufw allow 4000/tcp
```

**Paso 5. Compilar y levantar**

```bash
docker compose up -d --build
```

**Paso 6. Comprobar**

```bash
docker compose ps -a
```

Todos deben estar `Up`, salvo `sgit_keycloak_config`, que termina en `Exited (0)`. Keycloak puede tardar un par de minutos
la primera vez; mientras tanto, `ms-security` registra avisos de "Keycloak no disponible" y reintenta solo.

| Qué | Dirección |
|---|---|
| Sistema | `http://SERVIDOR:4000` |
| Documentación de la API (Scalar) | `http://SERVIDOR:4000/docs` |
| Consola de Keycloak | `http://SERVIDOR:4000/auth`, con `KEYCLOAK_ADMIN_USER` y `KEYCLOAK_ADMIN_PASSWORD` |

### Actualizar desde una versión anterior

Los datos se conservan y el `.env` existente sirve: las variables de direcciones (`SERVER_HOST`, `FRONTEND_URL`,
`KEYCLOAK_PUBLIC_URL`, `KEYCLOAK_ISSUER`, `APP_CORS`, `NEXT_PUBLIC_*`) ya no se usan y se pueden borrar.

```bash
git pull
docker compose up -d --build
```

## 3. Primer ingreso

1. Abrir `http://SERVIDOR:4000` y pulsar **Ingresar**.
2. Entrar con `SEED_ADMIN_USERNAME` y `SEED_ADMIN_PASSWORD`.
3. Keycloak pide una contraseña nueva: mínimo 10 caracteres con mayúscula, minúscula, número y símbolo.
4. En **Administración → Usuarios** se crean los demás usuarios, su perfil y sus unidades. Cada uno nace con una contraseña
   temporal que debe cambiar al entrar.

Los correos de "¿Has olvidado tu contraseña?" llegan a Mailpit, no a buzones reales. Para verlos desde otro equipo, abrir
un túnel y entrar a `http://localhost:8025`:

```bash
ssh -L 8025:127.0.0.1:8025 usuario@servidor
```

Para enviar correos reales hay que configurar el SMTP institucional en el realm `sgit` de Keycloak
(Realm settings → Email).

## 4. Levantar por partes

| Compose | Qué levanta | Archivo de variables |
|---|---|---|
| `docker-compose.yml` | Todo | `.env` |
| `backend/docker-compose.yml` | Infraestructura y 6 servicios, sin frontend | `backend/.env` |
| `backend/<servicio>/docker-compose.yml` | Solo ese servicio | `backend/<servicio>/.env` |
| `frontend/docker-compose.yml` | El frontend y el proxy de entrada | `frontend/.env` |

### Opción A: desde la raíz (recomendada)

Un solo `.env` para todo; se indica el servicio que se quiere levantar o actualizar:

```bash
docker compose up -d --build ms-inventory
```

### Opción B: cada carpeta por separado

En cada carpeta son los mismos tres pasos: copiar, completar y levantar.

```bash
cp .env.example .env
docker compose up -d --build
```

Con dos carpetas funciona todo el sistema:

| Carpeta | Qué levanta |
|---|---|
| `backend` | Base de datos, Keycloak, correo de pruebas y los 6 servicios |
| `frontend` | Interfaz y proxy de entrada |

Para levantar los servicios uno por uno, en `backend` se inicia solo la infraestructura y después se entra a cada carpeta
(`api-gateway`, `ms-security`, `ms-organization`, `ms-catalog`, `ms-inventory`, `ms-audit`, `frontend`):

```bash
docker compose up -d db keycloak keycloak-config mailpit
```

El orden no importa: cada servicio reintenta hasta que encuentra lo que necesita. Todo va en el mismo servidor. Solo las
contraseñas que se cambien deben ser iguales en cada carpeta donde aparecen:

| Variable | Dónde se repite |
|---|---|
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `backend/.env` y los 5 microservicios |
| `KEYCLOAK_ADMIN_CLIENT_SECRET` | `backend/.env` y `ms-security/.env` |
| `SEED_ADMIN_*` | `backend/.env` y `ms-security/.env` |

**No usar `--remove-orphans`**: borraría los contenedores de las demás carpetas.

## 5. Variables de entorno

Cada `.env.example` explica todas sus variables. Resumen de cuándo surte efecto un cambio:

| Variables | Cómo aplicar el cambio |
|---|---|
| `FRONTEND_PORT` | `docker compose up -d` (no hace falta recompilar) |
| `IDENTITY_CACHE_SECONDS`, `RATE_LIMIT_MAX`, `MS_INVENTORY_TIMEOUT_MS`, `SEED_DEMO_DATA`, puertos internos | `docker compose up -d` |
| `KEYCLOAK_ADMIN_CLIENT_SECRET` | `docker compose up -d` (se actualiza también en Keycloak) |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `KEYCLOAK_ADMIN_USER`, `KEYCLOAK_ADMIN_PASSWORD` | Solo al crear los datos por primera vez. Después hay que cambiarlas también dentro de PostgreSQL o Keycloak |
| `SEED_ADMIN_*` | Solo al crear el primer administrador |

Las tablas no las crea la aplicación: salen de `backend/db-init/03-tables.sql`, que PostgreSQL ejecuta solo al crear la base.
Un cambio de esquema se agrega como un script SQL nuevo en `db-init/` y, en una base existente, se aplica a mano:
conviene respaldar antes de actualizar.

## 6. Operación diaria

| Tarea | Comando (desde la raíz) |
|---|---|
| Ver el estado | `docker compose ps -a` |
| Ver los logs de un servicio | `docker compose logs -f --tail 100 api-gateway` |
| Reiniciar un servicio | `docker compose restart ms-inventory` |
| Detener todo, conservando los datos | `docker compose stop` |
| Volver a iniciar | `docker compose start` |
| Quitar los contenedores, conservando los datos | `docker compose down` |

> **`docker compose down -v` borra la base de datos y las cuentas de Keycloak.** No usarlo en un servidor con datos.

**Actualizar a una versión nueva** (respaldar antes):

```bash
git pull
docker compose up -d --build
```

Al reiniciar el servidor, los contenedores vuelven a arrancar solos si Docker está habilitado como servicio.

## 7. Respaldo y restauración

Todo está en PostgreSQL, en dos bases: `sgit` (inventarios, usuarios, auditoría) y `keycloak` (cuentas y contraseñas). Hay
que respaldar las dos juntas. Los comandos usan el usuario por defecto `sgit`; ajustarlo si se cambió `DB_USER`.

```bash
docker exec sgit_pgdb pg_dump -U sgit -Fc sgit > sgit.dump
docker exec sgit_pgdb pg_dump -U sgit -Fc keycloak > keycloak.dump
```

Restaurar **reemplaza los datos actuales**. Primero se detiene todo menos la base:

```bash
docker compose stop
docker compose start db
docker exec -i sgit_pgdb pg_restore -U sgit -d sgit --clean --if-exists < sgit.dump
docker exec -i sgit_pgdb pg_restore -U sgit -d keycloak --clean --if-exists < keycloak.dump
docker compose up -d
```

Guardar también una copia del `.env` en un lugar seguro: no está en el repositorio.

## 8. Usar HTTPS

No hay que cambiar nada en SGIT. Se pone delante de `FRONTEND_PORT` un proxy con el certificado (Caddy, Nginx, Traefik) y se
entra por la dirección `https://`. HTTP y HTTPS pueden convivir.

Caddy funciona sin más ajustes. Con Nginx hay que reenviar la dirección original:

```nginx
location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 16m;
}
```

**Sin HTTPS**, contraseñas y tokens viajan sin cifrar: usarlo solo en una red interna de confianza.

## 9. Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| "Web Crypto API is not available" al entrar por IP | Versión anterior del frontend: `git pull` y `docker compose up -d --build frontend`. Si sigue, recargar el navegador sin caché |
| "Cannot POST /sgit/api/v1/auth/session" | Versión anterior con tres puertos: el frontend llamaba a otra aplicación o a otro prefijo. `git pull` y `docker compose up -d --build` |
| "Invalid parameter: redirect_uri" | Keycloak no terminó de configurarse: `docker compose logs keycloak-config`. Con un proxy HTTPS propio, revisar que reenvíe `Host` y `X-Forwarded-Proto` ([sección 8](#8-usar-https)) |
| `502 Bad Gateway` | El servicio de destino está arrancando o detenido: `docker compose ps -a`. Keycloak puede tardar un par de minutos |
| "Su cuenta no está habilitada" | La cuenta existe en Keycloak, pero no en SGIT o está inactiva. Crearla o activarla en Administración → Usuarios |
| `password authentication failed` en los logs | `DB_PASSWORD` no es la contraseña con la que se creó la base |
| `keycloak-config` termina con error de acceso | `KEYCLOAK_ADMIN_PASSWORD` no es la contraseña con la que se creó Keycloak |
| `port is already allocated` | Cambiar ese puerto en `.env` y repetir `docker compose up -d --build` |
| Un servicio se reinicia sin parar | `docker compose logs --tail 100 <servicio>` |

## 10. Desarrollo local

Requisitos: Node 22+, Docker. Solo la infraestructura en Docker y los servicios en el host con recarga en caliente:

```bash
cd backend && docker compose -f docker-compose.dev.yml up -d
```

Luego, en una terminal por servicio (`api-gateway`, `ms-security`, `ms-organization`, `ms-catalog`, `ms-inventory`,
`ms-audit`), con su `.env` copiado desde `.env.example`:

```bash
cd backend/ms-security && npm install && npm run start:dev
```

Si un puerto del host está ocupado, ajustarlo en `backend/.env` (ver `backend/.env.example`, p. ej. `MAILPIT_UI_PORT`).

```powershell
cd frontend; npm install; npm run dev
```

En desarrollo no hay proxy: `frontend/.env` debe tener las `NEXT_PUBLIC_*` de `.env.example`.

| Servicio | URL |
|---|---|
| Frontend | http://localhost:4000 |
| API (gateway) | http://localhost:3000/sgit/api/v1 · documentación (Scalar) en http://localhost:3000/docs |
| Keycloak (realm `sgit`) | http://localhost:8180 · consola en http://localhost:8180/admin (usuario `admin` / `admin`, solo desarrollo) |
| Mailpit (correos de desarrollo) | http://localhost:8025 (o `MAILPIT_UI_PORT`) |
| PostgreSQL | localhost:54321 (bases `sgit` y `keycloak`) |

### Inicio de sesión (Keycloak)
- El login, la recuperación de contraseña, el bloqueo por intentos fallidos y el cambio de contraseña los atiende Keycloak
  (realm importado desde `backend/keycloak/realm-sgit.json` al crear el contenedor).
- SGIT conserva perfil, permisos y unidades asignadas de cada usuario. Al crear un usuario en Administración → Usuarios
  se crea también en Keycloak con contraseña temporal, que se exige cambiar en el primer ingreso.
- Usuario inicial: `SEED_ADMIN_USERNAME` (en `.env`, o en `backend/ms-security/.env` si se levanta por separado); su contraseña temporal es `SEED_ADMIN_PASSWORD`.
- Una cuenta que existe en Keycloak pero no en SGIT (o está inactiva) no puede entrar: recibe "cuenta no habilitada".
- Con `SEED_DEMO_DATA=true` se crea una jerarquía `[DEMO]` (DP → OT → establecimiento) para pruebas; no corresponde al catálogo oficial.

Configuración del frontend en desarrollo: `frontend/.env` o `.env.local` (ver `.env.example`): `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_KEYCLOAK_*`.
En desarrollo, el origen del frontend debe estar en `APP_CORS` de `backend/api-gateway/.env`.
