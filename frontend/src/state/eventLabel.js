// Pure: the map label for an event the user added from a poster, e.g.
// "NVIDIA Workshop" over "8 Oct · 12:00-16:00 · ALC 6103", and whether it is past.
const day = (date) =>
  new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(`${date}T12:00:00+08:00`))

export function eventLabel(e, now = new Date()) {
  if (!e?.added) return null
  const time = [e.time, e.endTime].filter(Boolean).join('-')
  const detail = [e.date && day(e.date), time, e.venue].filter(Boolean).join(' · ')
  const start = new Date(`${e.date}T${(e.time || '00:00').slice(0, 5)}:00+08:00`)
  return { title: e.eventName, detail, past: start.getTime() < now.getTime() }
}
