#!/bin/bash
# Configura el realm sgit según las variables de entorno (servicio keycloak-config de docker-compose.yml).
# Se puede repetir sin efectos secundarios.
set -euo pipefail

kc() { /opt/keycloak/bin/kcadm.sh "$@" --config /tmp/kcadm.config; }

echo "Esperando a Keycloak..."
ok=
for _ in $(seq 1 60); do
  if (exec 3<>/dev/tcp/keycloak/8080) 2>/dev/null; then ok=1; break; fi
  sleep 3
done
[ -n "$ok" ] || { echo "ERROR: Keycloak no respondió"; exit 1; }

if ! kc config credentials --server "$KEYCLOAK_URL" --realm master \
  --user "$KEYCLOAK_ADMIN_USER" --password "$KEYCLOAK_ADMIN_PASSWORD"; then
  echo "ERROR: no se pudo entrar como $KEYCLOAK_ADMIN_USER. KEYCLOAK_ADMIN_PASSWORD debe ser la contraseña con la que"
  echo "se creó Keycloak la primera vez (cambiar la variable después no cambia la contraseña guardada)."
  exit 1
fi

client_id() { kc get clients -r sgit -q clientId="$1" --fields id --format csv --noquotes; }

# Por defecto Keycloak rechaza HTTP desde IP públicas; se admite HTTP y HTTPS por igual.
kc update realms/sgit -s sslRequired=NONE

# Sin FRONTEND_URL, las rutas son relativas: tras el login solo se puede volver a la misma dirección con la que se entró.
# FRONTEND_URL solo se define en desarrollo, donde el frontend está en otro puerto.
FRONTEND_URL="${FRONTEND_URL:-}"
kc update "clients/$(client_id sgit-web)" -r sgit \
  -s "rootUrl=\"$FRONTEND_URL\"" \
  -s "redirectUris=[\"$FRONTEND_URL/*\"]" \
  -s "webOrigins=[\"+\"]" \
  -s "attributes.\"post.logout.redirect.uris\"=+"

if [ -n "${KEYCLOAK_ADMIN_CLIENT_SECRET:-}" ]; then
  kc update "clients/$(client_id sgit-backend)" -r sgit -s secret="$KEYCLOAK_ADMIN_CLIENT_SECRET"
fi

echo "Listo: sgit-web -> ${FRONTEND_URL:-la dirección con la que se entre}"
