# SGIT-MSP · Frontend

Next.js 16 (App Router, Cache Components) + React 19 + Tailwind CSS 4, organizado por capacidades de negocio
(*screaming architecture*). Ver `../docs/arquitectura.md`.

```powershell
npm install; npm run dev
```

| Script | Uso |
|---|---|
| `npm run dev` | Desarrollo en http://localhost:4000 |
| `npm run build` / `npm start` | Compilación y servidor de producción |
| `npm run lint` | ESLint (incluye reglas de React 19) |

Variables: ver `.env.example`. Con Docker: `docker compose up -d --build`; también levanta `proxy/`
(Nginx), que publica un solo puerto y reparte `/sgit/api` a la API y `/auth` a Keycloak. Las `NEXT_PUBLIC_*` son solo para
desarrollo: la imagen usa rutas del mismo origen (`/sgit/api/v1` y `/auth`).

El login funciona sin HTTPS: `modules/auth/lib/insecure-context-crypto.ts` completa las funciones de Web Crypto que el
navegador solo ofrece en HTTPS o `localhost`.
