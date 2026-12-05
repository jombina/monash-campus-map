import { readLocal, writeLocal } from './storage.js'

const KEY = 'naung.sessionId'

// Random id kept on this device, so usage events from one phone group
// together without any personal data. randomUUID needs a secure context;
// plain-http LAN testing falls back to Math.random.
export function getSessionId() {
  const saved = readLocal(KEY)
  if (saved) return saved
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  writeLocal(KEY, id)
  return id
}
