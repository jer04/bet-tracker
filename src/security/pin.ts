import type { KeyValueStorage } from '../storage/localData'

/**
 * The optional 4-digit PIN. It's a lock on the app's screens, not encryption:
 * the data itself stays readable in browser storage. Only a salted hash of
 * the PIN is kept, on this device only, never in the backup or an export.
 */

const KEY = 'bet-tracker:pin'

type Storage = KeyValueStorage & { removeItem?: (key: string) => void }

interface StoredPin {
  salt: string
  hash: string
}

export const isValidPin = (pin: string) => /^\d{4}$/.test(pin)

export function hasPin(storage: Storage): boolean {
  return readStored(storage) !== null
}

export async function setPin(storage: Storage, pin: string): Promise<void> {
  if (!isValidPin(pin)) throw new Error('A PIN is 4 digits.')
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
  storage.setItem(KEY, JSON.stringify({ salt, hash: await hash(pin, salt) } satisfies StoredPin))
}

export async function checkPin(storage: Storage, pin: string): Promise<boolean> {
  const stored = readStored(storage)
  return stored !== null && (await hash(pin, stored.salt)) === stored.hash
}

export function removePin(storage: Storage): void {
  storage.removeItem?.(KEY)
}

function readStored(storage: Storage): StoredPin | null {
  try {
    const raw = storage.getItem(KEY)
    const v = raw ? (JSON.parse(raw) as StoredPin) : null
    return v && typeof v.salt === 'string' && typeof v.hash === 'string' ? v : null
  } catch {
    return null
  }
}

async function hash(pin: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`)
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}
