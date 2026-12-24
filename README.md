# SGIT-MSP — Sistema de Gestión de Inventarios Tecnológicos

Implementación del documento funcional `SGIT-MSP_V1.0.pdf` (Ministerio de Salud Pública).
`SGI-LevantamientoInformacion.xlsx` se usó solo como referencia de campos (columnas B–BL).

| Carpeta | Contenido |
|---|---|
| `backend/` | NestJS 11, un proyecto independiente por servicio (estructura tipo `mpi-api`): `api-gateway` (HTTP, Fastify) + 5 microservicios TCP, cada uno con su `src/` y `lib/` |
| `frontend/` | Next.js 16 (App Router) con arquitectura modular *screaming* |
| `docs/arquitectura.md` | Decisiones, estructura y mapa de pantallas ↔ módulos |
| `docs/analisis-funcional.md` | Opción por opción: PDF y Excel frente a lo implementado, brechas y prioridades |

## Despliegue en un servidor (Docker Compose)

Requisito: Docker con Compose 2.24 o posterior. Funciona con o sin HTTPS.

```bash
cp .env.example .env
```

En `.env`, poner la IP o dominio del servidor en `SERVER_HOST` y cambiar las contraseñas. Los puertos públicos son
`FRONTEND_PORT`, `API_GATEWAY_PORT` y `KEYCLOAK_PORT`; las URL se arman solas. Después:

```bash
docker compose up -d --build
```

Los tres puertos públicos deben estar abiertos en el firewall. La base de datos, Mailpit y los microservicios se publican
solo en `127.0.0.1` del servidor: los puertos TCP de los microservicios no piden autenticación y no deben abrirse a la red.

| Compose | Qué levanta | Variables |
|---|---|---|
| `docker-compose.yml` | Todo | `.env` |
| `backend/docker-compose.yml` | Infraestructura + 6 servicios, sin frontend | `backend/.env` |
| `backend/<servicio>/docker-compose.yml` | Solo ese servicio | `backend/<servicio>/.env` |
| `frontend/docker-compose.yml` | Solo el frontend | `frontend/.env` |

Cada carpeta tiene su `.env.example` con todas las variables comentadas. Con el compose general solo cuenta el `.env` de la
raíz, y desde ahí también se actualiza un servicio suelto:

```bash
docker compose up -d --build ms-inventory
```

A tener en cuenta:
- **Cambiar IP, dominio o puertos:** editar `.env` y repetir `docker compose up -d --build`. Las `NEXT_PUBLIC_*` del
  frontend quedan fijadas al compilar, por eso hace falta `--build`.
- **`keycloak-config`** es una tarea única: en cada `up` ajusta en Keycloak la dirección del frontend y termina
  (`Exited (0)` es lo normal). Si el login responde "Invalid parameter: redirect_uri", ver `docker compose logs keycloak-config`.
- **Contraseñas de PostgreSQL y de la consola de Keycloak:** se aplican solo al crear los volúmenes por primera vez.
- **Levantar servicios por separado:** todos usan el mismo proyecto de Compose (`sgit`), así que el aviso
  "Found orphan containers" es normal. **No usar `--remove-orphans`**: borraría los demás contenedores.
- **Sin HTTPS**, contraseñas y tokens viajan sin cifrar: usarlo solo en una red interna de confianza. Con un proxy HTTPS
  basta con cambiar las URL de `.env` (`FRONTEND_URL`, `KEYCLOAK_PUBLIC_URL`, `NEXT_PUBLIC_API_URL`).

## Puesta en marcha (desarrollo)

Requisitos: Node 22+, Docker. Solo la infraestructura en Docker y los servicios en el host con recarga en caliente:

```bash
cd backend && docker compose up -d db keycloak keycloak-config mailpit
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

| Servicio | URL |
|---|---|
| Frontend | http://localhost:4000 |
| API (gateway) | http://localhost:3000/sgit/api · Swagger en http://localhost:3000/docs |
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
El origen del frontend debe estar en `APP_CORS` del backend y en los *redirect URIs* del cliente `sgit-web` del realm.
