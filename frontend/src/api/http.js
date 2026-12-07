// Shared fetch helpers for the endpoint clients. No UI code lives in api/.

const BASE = import.meta.env?.VITE_API_BASE || ""

// ILMU credit is limited: every endpoint call is one try — any failure throws
// immediately and the caller says so. No retries.
// Our own wait ran out (the server may still be working), as opposed to a
// network failure.
export class TimeoutError extends Error {
  constructor() {
    super("timeout")
    this.name = "TimeoutError"
  }
}

// The server answered with an error: keep its own message when it gave one.
async function httpError(res) {
  const body = await res.json().catch(() => null)
  const err = new Error(typeof body?.message === "string" ? body.message : `HTTP ${res.status}`)
  err.status = res.status
  return err
}

export async function postForm(path, form, timeoutMs = 20000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(BASE + path, { method: "POST", body: form, signal: ctrl.signal })
    if (!res.ok) throw await httpError(res)
    return await res.json()
  } catch (err) {
    if (ctrl.signal.aborted) throw new TimeoutError()
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export async function getJson(path, params = {}, timeoutMs = 20000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""),
    ).toString()
    const res = await fetch(BASE + path + (qs ? `?${qs}` : ""), { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

// Answers cached by input hash, reused for 10 minutes.
const TTL_MS = 10 * 60 * 1000
const cache = new Map()

export const hashKey = (parts) => JSON.stringify(parts)

export function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return undefined
  if (Date.now() - hit.t > TTL_MS) {
    cache.delete(key)
    return undefined
  }
  return structuredClone(hit.value)
}

export function cachePut(key, value) {
  if (value?.ok === false) return // "try again" must reach the server
  cache.set(key, { t: Date.now(), value: structuredClone(value) })
}

// JSON POST with keepalive, so an event sent as the page closes still lands.
export async function postJson(path, body, timeoutMs = 5000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
  } finally {
    clearTimeout(timer)
  }
}
