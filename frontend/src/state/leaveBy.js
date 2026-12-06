import { timeLabel } from './upcoming.js'

// Leave-by for the next class, from the covered route's real walking time.
// Pure: the route call lives in actions/leaveByActions.js; before it answers
// — or when it can't — the walk falls back to the old fixed estimate.

const WALK_M_PER_S = 1.2
const MIN_WALK_MIN = 1

export const FALLBACK_WALK_MIN = 8

// Leave advice only makes sense for a class today, within the next few hours.
const LEAVE_WINDOW_MS = 3 * 60 * 60 * 1000

export function isLeaveDue(classStart, now = new Date()) {
  const start = new Date(classStart)
  return start.toDateString() === now.toDateString() && start - now <= LEAVE_WINDOW_MS
}

// Covered-option walk minutes: the route's own figure, so the next-up card
// agrees with Route compare; else distance / 1.2 m/s, rounded up, at least 1.
// No usable distance -> null, so the fallback estimate applies instead.
export function coveredWalkMinutes(covered) {
  const own = Number(covered?.minutes)
  if (own > 0) return Math.max(MIN_WALK_MIN, Math.round(own))
  const metres = Number(covered?.totalMetres)
  if (!Number.isFinite(metres) || metres <= 0) return null
  return Math.max(MIN_WALK_MIN, Math.ceil(metres / WALK_M_PER_S / 60))
}

// Leave-by time: class start minus the walk and a lift/door buffer. Missing
// walk minutes use the fixed estimate.
export function leaveBy(classStart, walkMinutes = FALLBACK_WALK_MIN, bufferMin = 2) {
  const walk = walkOf(walkMinutes) ?? FALLBACK_WALK_MIN
  return new Date(new Date(classStart).getTime() - (walk + bufferMin) * 60000)
}

// Whole walk minutes, at least 1; null (not 0) when the input is absent.
const walkOf = (walkMinutes) => {
  if (walkMinutes == null) return null
  const min = Number(walkMinutes)
  if (!Number.isFinite(min)) return null
  return Math.max(MIN_WALK_MIN, Math.round(min))
}

// "covered 9 min" — the chip's second line, only once the route answered.
export const coveredLabel = (walkMinutes) => {
  const min = walkOf(walkMinutes)
  return min == null ? null : `covered ${min} min`
}

// "Leave 10:52" — the chip's main line for a class.
export const leaveTimeLabel = (item, walkMinutes) => `Leave ${timeLabel(leaveBy(item.start, walkMinutes))}`

// "Leave 10:52 · covered 9 min"; null for events and absent items.
export const leaveLabel = (item, walkMinutes) =>
  item?.kind === 'class' ? [leaveTimeLabel(item, walkMinutes), coveredLabel(walkMinutes)].filter(Boolean).join(' · ') : null

// "Leave now · covered 9 min" — rain inside the walk.
export const leaveNowLabel = (walkMinutes) => ['Leave now', coveredLabel(walkMinutes)].filter(Boolean).join(' · ')

// True when the live weather line puts rain inside the walk (or it is
// already raining): leaving now beats the clock.
export function rainWithinWalk(weatherData, walkMinutes) {
  if (!weatherData) return false
  if (weatherData.mode === 'Rain') return true
  const rainIn = /rain in (\d+)\s*min/i.exec(String(weatherData.line ?? ''))
  if (!rainIn) return false
  return Number(rainIn[1]) <= (walkOf(walkMinutes) ?? FALLBACK_WALK_MIN)
}
