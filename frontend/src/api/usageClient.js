import { postJson } from './http.js'

// POST /usage — one fire-and-forget event. Logging must never surface to
// the user, so every failure is swallowed.
export function sendUsage(event) {
  return postJson('/usage', event).catch(() => {})
}
