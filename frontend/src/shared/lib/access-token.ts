/**
 * Punto único para obtener el access token vigente. El módulo de autenticación registra el proveedor
 * (Keycloak, con renovación automática); `shared` no conoce a Keycloak.
 */
type TokenProvider = () => Promise<string | null>;

let provider: TokenProvider = async () => null;

export function setAccessTokenProvider(next: TokenProvider) {
  provider = next;
}

export function getAccessToken() {
  return provider();
}
