# syntax=docker/dockerfile:1
# Imagen de producción del frontend (SGIT-MSP).
# No guarda direcciones: el navegador llama a la API y a Keycloak en el mismo origen, a través de ./proxy.
FROM node:22-bookworm-slim AS build

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --fetch-retries=5 --fetch-retry-maxtimeout=120000

COPY . .

ENV NEXT_STANDALONE=true
RUN npm run build && mkdir -p public

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    TZ=America/Guayaquil \
    HOSTNAME=0.0.0.0 \
    PORT=4000

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

USER node
EXPOSE 4000
CMD ["node", "server.js"]
