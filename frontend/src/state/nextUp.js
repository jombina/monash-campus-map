import { isLeaveDue, leaveLabel, leaveNowLabel, rainWithinWalk } from './leaveBy.js'
import { dayHeader, timeLabel } from './upcoming.js'
import { nextUpPlace } from './libraryEntrance.js'
import { placeName } from '../ui/format/placeName.js'

// Pure: the next-up card's first two lines for the next Upcoming item.
// Line 1 "FIT1045 · Library"; line 2 the leave-by line (classes) or the
// start time (events, and classes not due yet); urgent when rain falls inside
// the walk of a due class.
const placeOf = (item) => item.raw?.room ?? item.raw?.venue ?? item.roomLabel ?? null

function startsLine(start, now) {
  const day = dayHeader(start, now)
  const prefix = day === 'Today' ? '' : `${day === 'Tomorrow' ? 'tomorrow' : day} `
  return `Starts ${prefix}${timeLabel(start)}`
}

export function nextUpLines(item, walkMinutes, weatherData, now = new Date(), weather = 'Clear') {
  if (!item) return null
  const place = nextUpPlace(placeOf(item), weather)
  const title = [item.shortTitle ?? item.title, placeName(place) ?? place].filter(Boolean).join(' · ')
  if (item.kind !== 'class' || !isLeaveDue(item.start, now)) return { title, when: startsLine(item.start, now), urgent: false }
  const urgent = rainWithinWalk(weatherData, walkMinutes)
  return { title, when: urgent ? leaveNowLabel(walkMinutes) : leaveLabel(item, walkMinutes), urgent }
}
