// Usage event payloads (pure). Only route numbers and yes/no answers, never
// names, rooms or positions.
export const roundM = (m) => (Number.isFinite(m) ? Math.round(m) : null)

export function routeViewedProps(options) {
  return {
    fastestOpenM: roundM(options?.fastest?.openMetres),
    coveredOpenM: roundM(options?.covered?.openMetres),
    fastestMin: roundM(options?.fastest?.minutes),
    coveredMin: roundM(options?.covered?.minutes),
  }
}

export const makeEvent = (sessionId, event, props = {}, now = Date.now()) => ({ sessionId, event, props, ts: now })
