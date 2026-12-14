# SGIT-MSP — Sistema de Gestión de Inventarios Tecnológicos

Implementación del documento funcional `SGIT-MSP_V1.0.pdf` (Ministerio de Salud Pública).
`SGI-LevantamientoInformacion.xlsx` se usó solo como referencia de campos (columnas B–BL).

| Carpeta | Contenido |
|---|---|
| `backend/` | NestJS 11, un proyecto independiente por servicio (estructura tipo `mpi-api`): `api-gateway` (HTTP, Fastify) + 5 microservicios TCP, cada uno con su `src/` y `lib/` |
| `frontend/` | Next.js 16 (App Router) con arquitectura modular *screaming* |
| `docs/arquitectura.md` | Decisiones, estructura y mapa de pantallas ↔ módulos |
| `docs/analisis-funcional.md` | Opción por opción: PDF y Excel frente a lo implementado, brechas y prioridades |

## Puesta en marcha (desarrollo)

Requisitos: Node 22+, Docker.

Todo el backend con Docker: `backend/docker-compose.yml` levanta la infraestructura e incluye el
`docker-compose.yml` de cada servicio (red compartida `sgit-net`).

```bash
cd backend && docker compose up -d --build
```

Solo un servicio (además de lo que ya esté arriba), desde la raíz o desde su carpeta:

```bash
cd backend && docker compose up -d --build ms-inventory
```

```bash
cd backend/ms-inventory && docker compose up -d --build
```

Solo infraestructura, para ejecutar los servicios en el host con recarga en caliente:

```bash
cd backend && docker compose up -d db keycloak mailpit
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
- Usuario inicial: `SEED_ADMIN_USERNAME` de `backend/.env`; su contraseña temporal es `SEED_ADMIN_PASSWORD`.
- Una cuenta que existe en Keycloak pero no en SGIT (o está inactiva) no puede entrar: recibe "cuenta no habilitada".
- Con `SEED_DEMO_DATA=true` se crea una jerarquía `[DEMO]` (DP → OT → establecimiento) para pruebas; no corresponde al catálogo oficial.

Configuración del frontend: `frontend/.env.local` (ver `.env.example`): `NEXT_PUBLIC_API_URL` y `NEXT_PUBLIC_KEYCLOAK_*`.
El origen del frontend debe estar en `APP_CORS` del backend y en los *redirect URIs* del cliente `sgit-web` del realm.
