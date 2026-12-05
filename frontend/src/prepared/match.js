// Which inputs have a prepared answer. Mirrors the backend's
// services/prepared_match.py, so Demo mode agrees with it when offline.

// SHA-256 of the sample timetable screenshot (e2e/fixtures/timetable.png).
export const SAMPLE_IMAGE_SHA256 = 'd46e4bc052cac37ef816e8ee68dc8ee2b90983ed086035d7c973c9fd4f29cb3e'

export const PREPARED_FROM_ID = '1000776049' // Auditorium 2
export const PREPARED_TO_ID = '1000774330' // Library

const FROM_AUD2 = /\baud(itorium)?\s*2\b/
const TO_LIBRARY = /\blibrar(y|ari)\b|\bperpustakaan\b/

export function isPreparedQuestion(text) {
  const q = (text ?? '').toLowerCase()
  return FROM_AUD2.test(q) && TO_LIBRARY.test(q)
}

export async function isSampleImage(file) {
  // crypto.subtle is missing on plain http; that counts as no match.
  if (!file || !globalThis.crypto?.subtle) return false
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return hex === SAMPLE_IMAGE_SHA256
}
