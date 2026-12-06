// Pure upcoming list: today's and later-this-week classes and events merged
// into one time-sorted list. No React, no fetch.

import { classTitle } from './classes.js'

// A full week of classes must fit: the list scrolls rather than hide any.
const MAX_ITEMS = 30
const WEEK_AHEAD_MS = 7 * 24 * 60 * 60 * 1000

// "6A · L3 · 6304" from a class/event shape; "Building 6A" shortens to
// "6A" so the label stays one line.
const shortBuilding = (b) => (b ? String(b).replace(/^Building\s+/i, '') : null)

export function roomLabel({ building, level, room, venue } = {}) {
  return [shortBuilding(building), level != null ? `L${level}` : null, room ?? venue].filter(Boolean).join(' · ')
}

const asDate = (v) => (v == null ? null : v instanceof Date ? v : new Date(v))
const msOf = (d) => (d ? d.getTime() : NaN)

// Classes may carry ISO start/end, or a day name + "HH:MM" times (backend
// shape); events carry date ("YYYY-MM-DD") + time. Both become a real Date
// so the list can sort and drop past items.
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const dateFromDayTime = (day, time, now) => {
  const short = (day ?? '').trim().toLowerCase().slice(0, 3)
  const idx = short.length === 3 ? DAYS.findIndex((d) => d.startsWith(short)) : -1
  const hm = /^(\d{1,2}):(\d{2})/.exec(time ?? '')
  if (idx < 0 || !hm) return null
  const d = new Date(now)
  d.setHours(Number(hm[1]), Number(hm[2]), 0, 0)
  // next occurrence of that weekday (today counts)
  let delta = (idx - d.getDay() + 7) % 7
  if (delta === 0 && d.getTime() < now.getTime()) delta = 7
  d.setDate(d.getDate() + delta)
  return d
}

const startOf = (item, kind, now) => {
  if (kind === 'event') {
    if (!item.date) return null
    return asDate(`${item.date}T${(item.time ?? '00:00').slice(0, 5)}:00`)
  }
  const iso = asDate(item.start)
  if (iso && !Number.isNaN(iso.getTime())) return iso
  return dateFromDayTime(item.day, item.startTime, now)
}

const endOf = (item, kind, now) => {
  if (kind === 'event') return null
  const iso = asDate(item.end)
  if (iso && !Number.isNaN(iso.getTime())) return iso
  const start = startOf(item, 'class', now)
  return start ? dateFromDayTime(item.day, item.endTime, now) : null
}

// Day header when the list spans more than one day: Today / Tomorrow / weekday.
export function dayHeader(date, now) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const days = Math.round((d - today) / (24 * 60 * 60 * 1000))
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return new Intl.DateTimeFormat('en-MY', { weekday: 'long', timeZone: 'Asia/Kuala_Lumpur' }).format(d)
}

// Drop items that already ended today, keep the next seven days, sort by
// start, mark the first one as next, cap the list. The user's own past
// posters follow, marked isPast.
export function buildUpcoming(classes, events, now = new Date()) {
  const nowMs = now.getTime()
  const rows = []
  for (const [i, c] of (classes ?? []).entries()) {
    const start = startOf(c, 'class', now)
    const end = endOf(c, 'class', now) ?? start
    if (!start || msOf(end) < nowMs) continue
    rows.push({
      id: `class-${c.key ?? i}-${msOf(start)}`,
      kind: 'class',
      title: classTitle(c),
      // next-up card: one line, so the unit code alone
      shortTitle: c.unitCode || classTitle(c),
      needsPlace: !!c.needsPlace,
      start,
      end,
      placeId: c.placeId ?? null,
      roomLabel: roomLabel(c),
      raw: c,
    })
  }
  const past = []
  for (const e of events ?? []) {
    const start = startOf(e, 'event')
    if (!start) continue
    const isPast = msOf(start) < nowMs
    // Only the user's own posters stay listed once past, marked as such.
    if (isPast && !e.added) continue
    ;(isPast ? past : rows).push({
      id: `event-${e.eventName}-${msOf(start)}`,
      kind: 'event',
      title: e.eventName ?? 'Event',
      start,
      end: endOf(e, 'event'),
      placeId: e.placeId ?? null,
      roomLabel: roomLabel(e),
      raw: e,
      ...(isPast && { isPast: true }),
    })
  }
  const week = rows
    .filter((r) => msOf(r.start) < nowMs + WEEK_AHEAD_MS)
    .sort((a, b) => msOf(a.start) - msOf(b.start))
    .slice(0, MAX_ITEMS)
  if (week.length) week[0].isNext = true
  return [...week, ...past.sort((a, b) => msOf(a.start) - msOf(b.start))]
}

// The rows still ahead (the next-up card and the class count skip past ones).
export const ahead = (rows) => rows.filter((r) => !r.isPast)

// "14:00" from a row start, Asia/Kuala_Lumpur like the rest of the UI.
export const timeLabel = (start) =>
  new Intl.DateTimeFormat('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(start))

// "8 Oct" for a past row, where the time alone would hide that it is over.
export const dateLabel = (start) =>
  new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(start))

// Leave-by times moved to leaveBy.js: the walk minutes come from the covered
// route (actions/leaveByActions.js), falling back to a fixed estimate there.
