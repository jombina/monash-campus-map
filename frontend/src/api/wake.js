// Wake the sleeping Render backend as the page loads, so a User-mode route
// request doesn't wait for a cold boot. Fire-and-forget: the result is ignored
// and any failure is swallowed — Demo mode never calls this at all, and User
// mode falls back to sample data if the backend is still waking.
import { getJson } from './http.js'

let sent = false

export function wakeBackend() {
  if (sent) return
  sent = true
  getJson('/health', {}, 10000).catch(() => {})
}
