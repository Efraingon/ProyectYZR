/** Utilidades de hash de contraseña usando Web Crypto API (SHA-256 + salt).
 * Disponible en Server Actions y Server Components de Next.js.
 */

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  const binary = String.fromCharCode(...bytes);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from({ length: binary.length }, (_, i) => binary.charCodeAt(i));
}

async function sha256(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  return toBase64Url(new Uint8Array(buf));
}

function randomSalt(length = 16): string {
  const arr = crypto.getRandomValues(new Uint8Array(length));
  return toBase64Url(arr);
}

export interface PasswordHash {
  algorithm: string;
  salt: string;
  hash: string;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomSalt();
  const combined = password + salt;
  const hash = await sha256(combined);
  return `sha256:${salt}:${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const parts = stored.split(":");
    if (parts.length !== 3 || parts[0] !== "sha256") return false;
    const [, salt, hash] = parts;
    const computed = await sha256(password + salt);
    // Constant-time comparison
    if (computed.length !== hash.length) return false;
    let diff = 0;
    for (let i = 0; i < computed.length; i += 1) {
      diff |= computed.charCodeAt(i) ^ hash.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}
