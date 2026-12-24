# API Gateway — SGIT-MSP

Punto de entrada HTTP (Fastify) del SGIT-MSP: autenticación con Keycloak (JWT), permisos, validación de DTOs, respuestas JSend y Swagger en `/docs`. Reenvía cada petición por TCP al microservicio correspondiente.

Proyecto NestJS 11 independiente: no importa código de otros servicios. Lo compartido (patrones TCP, errores,
constantes de dominio, logging) vive en su propio `lib/` (alias `lib/*`).

- **Puerto:** `3000` (`API_GATEWAY_PORT`)
- **Depende en ejecución de:** ms-security, ms-organization, ms-catalog, ms-inventory, ms-audit (TCP)

## Estructura

```
src/   main.ts, app.module.ts, modules/<dominio>/{controllers,dto,services}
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
