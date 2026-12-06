// Which inputs have a prepared answer. Mirrors the backend's
// services/prepared_match.py, so Judge mode agrees with it when offline.
import { SNAP_SAMPLES } from '../data/snapSamples.js'

export const PREPARED_FROM_ID = '1000776049' // Auditorium 2
export const PREPARED_TO_ID = '1000774330' // Library

const FROM_AUD2 = /\baud(itorium)?\s*2\b/
const TO_LIBRARY = /\blibrar(y|ari)\b|\bperpustakaan\b/

export function isPreparedQuestion(text) {
  const q = (text ?? '').toLowerCase()
  return FROM_AUD2.test(q) && TO_LIBRARY.test(q)
}

async function sha256Hex(file) {
  // crypto.subtle is missing on plain http; that counts as no match.
  if (!file || !globalThis.crypto?.subtle) return null
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

// True when the file is exactly the Snap sample for that option.
export async function isSample(kind, file) {
  const hex = await sha256Hex(file)
  const sample = SNAP_SAMPLES[kind]
  return !!hex && (hex === sample?.sha256 || !!sample?.servedSha256?.includes(hex))
}

export const isSampleImage = (file) => isSample('timetable', file)
