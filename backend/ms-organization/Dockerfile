# syntax=docker/dockerfile:1
# Imagen de producción de ms-organization (SGIT-MSP). La configuración llega por variables de entorno al ejecutar
# el contenedor: el .env nunca se copia a la imagen.
FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --fetch-retries=5 --fetch-retry-maxtimeout=120000

COPY nest-cli.json tsconfig.json tsconfig.app.json tsconfig.build.json ./
COPY lib ./lib
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV TZ=America/Guayaquil

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

USER node
EXPOSE 30001
CMD ["node", "dist/src/main.js"]
