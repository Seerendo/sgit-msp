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

Variable: `NEXT_PUBLIC_API_URL` (por defecto `http://localhost:3000/sgit/api`).
