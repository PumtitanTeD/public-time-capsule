/**
 * Password hashing for local demo accounts.
 *
 * PBKDF2-SHA256 with a random per-user salt. Plain-text passwords are never
 * written to IndexedDB or localStorage. This protects against casually reading
 * the database, NOT against a determined attacker with access to the machine —
 * see docs/SECURITY_LIMITATIONS.md.
 */

const ITERATIONS = 120_000
const KEY_LENGTH_BITS = 256

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error(
      'Web Crypto (crypto.subtle) ไม่พร้อมใช้งานในเบราว์เซอร์นี้ จึงไม่สามารถแฮชรหัสผ่านได้',
    )
  }
  return subtle
}

export function randomSaltBase64(bytes = 16): string {
  const buffer = new Uint8Array(bytes)
  globalThis.crypto.getRandomValues(buffer)
  return bytesToBase64(buffer)
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export async function hashPassword(
  password: string,
  saltBase64: string = randomSaltBase64(),
): Promise<{ hash: string; salt: string }> {
  const subtle = getSubtle()
  const encoder = new TextEncoder()
  const key = await subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(saltBase64) as BufferSource,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    key,
    KEY_LENGTH_BITS,
  )
  return { hash: bytesToBase64(new Uint8Array(bits)), salt: saltBase64 }
}

/** Constant-time-ish comparison to avoid trivial timing leaks. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function verifyPassword(
  password: string,
  saltBase64: string,
  expectedHash: string,
): Promise<boolean> {
  const { hash } = await hashPassword(password, saltBase64)
  return safeEqual(hash, expectedHash)
}

export const DEMO_PASSWORD = 'dream136'
