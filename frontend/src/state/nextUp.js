import { leaveLabel, leaveNowLabel, rainWithinWalk } from './leaveBy.js'
import { timeLabel } from './upcoming.js'

// Pure: the next-up card's first two lines for the next Upcoming item.
// Line 1 "FIT1045 · Library"; line 2 the leave-by line (classes) or the
// start time (events); urgent when rain falls inside the walk.
const placeOf = (item) => item.raw?.room ?? item.raw?.venue ?? item.roomLabel ?? null

export function nextUpLines(item, walkMinutes, weatherData) {
  if (!item) return null
  const title = [item.title, placeOf(item)].filter(Boolean).join(' · ')
  if (item.kind !== 'class') return { title, when: `Starts ${timeLabel(item.start)}`, urgent: false }
  const urgent = rainWithinWalk(weatherData, walkMinutes)
  return { title, when: urgent ? leaveNowLabel(walkMinutes) : leaveLabel(item, walkMinutes), urgent }
}
