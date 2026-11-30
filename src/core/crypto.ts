/** Cifrado de las tablas exportadas con contraseña (AES-GCM 256 + PBKDF2-SHA256). Todo con Web Crypto. */

const ITERATIONS = 250_000
const enc = new TextEncoder()
const dec = new TextDecoder()

const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function deriveKey(password: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export interface EncryptedPayload {
  format: 'anonymo'
  version: 1
  encrypted: true
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  iv: string
  data: string
}

export interface PlainPayload<T> {
  format: 'anonymo'
  version: 1
  encrypted: false
  data: T
}

export async function encryptJSON<T>(value: T, password: string): Promise<EncryptedPayload> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt)
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))
  return {
    format: 'anonymo',
    version: 1,
    encrypted: true,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: toB64(salt) },
    iv: toB64(iv),
    data: toB64(data),
  }
}

export async function decryptJSON<T>(payload: EncryptedPayload, password: string): Promise<T> {
  const key = await deriveKey(password, fromB64(payload.kdf.salt))
  try {
    const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(payload.iv) as BufferSource }, key, fromB64(payload.data) as BufferSource)
    return JSON.parse(dec.decode(data)) as T
  } catch {
    throw new Error('Contraseña incorrecta o archivo dañado')
  }
}

export function isAnonymoPayload(x: unknown): x is EncryptedPayload | PlainPayload<unknown> {
  return !!x && typeof x === 'object' && (x as { format?: string }).format === 'anonymo'
}
