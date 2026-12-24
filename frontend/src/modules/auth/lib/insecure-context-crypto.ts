import { sha256 } from '@noble/hashes/sha2.js';

/**
 * Los navegadores solo exponen `crypto.subtle` y `crypto.randomUUID` en contextos seguros (HTTPS o localhost).
 * keycloak-js los necesita para PKCE, `state` y `nonce`: por `http://<ip>` falla con "Web Crypto API is not available".
 * Aquí se completa solo lo que falta. En un contexto seguro no cambia nada: se usa la implementación nativa.
 * `crypto.getRandomValues` sí está disponible sin HTTPS, así que los valores siguen siendo aleatorios criptográficos.
 */
export function ensureWebCrypto() {
  const target = globalThis.crypto;
  if (!target) return;

  if (typeof target.randomUUID === 'undefined') {
    Object.defineProperty(target, 'randomUUID', { configurable: true, value: randomUUID });
  }
  if (typeof target.subtle === 'undefined') {
    Object.defineProperty(target, 'subtle', { configurable: true, value: { digest } });
  }
}

/** UUID v4 (RFC 9562). */
function randomUUID() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

/** Único algoritmo que usa keycloak-js (PKCE S256). */
async function digest(algorithm: string, data: Uint8Array) {
  if (algorithm !== 'SHA-256') throw new Error(`Algoritmo no disponible sin HTTPS: ${algorithm}`);
  return sha256(data).slice().buffer;
}
