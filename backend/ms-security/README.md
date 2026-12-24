# ms-security — SGIT-MSP

Usuarios, perfiles, permisos y unidades asignadas. Sincroniza las cuentas con Keycloak (cliente `sgit-backend`) y resuelve la identidad SGIT para el gateway. Esquema PostgreSQL `security`.

Proyecto NestJS 11 independiente: no importa código de otros servicios. Lo compartido (patrones TCP, errores,
constantes de dominio, logging) vive en su propio `lib/` (alias `lib/*`).

- **Puerto:** `30000` (`MS_SECURITY_PORT`)
- **Depende en ejecución de:** ms-audit (eventos TCP), Keycloak, PostgreSQL

## Estructura

```
src/   main.ts, app.module.ts, application/, domain/, infrastructure/
lib/   config/, modules/, shared/
```

## Configuración

```bash
cp .env.example .env
```

## Desarrollo

```bash
npm install
npm run start:dev
```

## Producción

```bash
npm run build
npm run start:prod
```

Con Docker: `docker compose up -d --build` (lee `.env`; la infraestructura debe estar arriba). Para desplegar
todo el sistema, ver el `README.md` de la raíz.

## Calidad

| Script | Uso |
|---|---|
| `npm run lint` / `npm run lint:fix` | ESLint (`eslint.config.ts`) |
| `npm run format` | Prettier (`.prettierrc`) |
| `npm run typecheck` | Verificación de tipos |
| `npm run resolve:audit` | Knip: archivos, exports y dependencias sin uso |
| `npm test` | Jest |
