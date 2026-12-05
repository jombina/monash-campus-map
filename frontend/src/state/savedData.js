import { readLocal, writeLocal } from '../device/storage.js'

// User mode keeps the student's own timetable and poster events on the phone.
const KEY = 'naung.userData'

export function parseSaved(raw) {
  let data = null
  try {
    data = JSON.parse(raw ?? 'null')
  } catch {
    data = null
  }
  const list = (v) => (Array.isArray(v) ? v.filter((i) => i && typeof i === 'object') : [])
  return { timetable: list(data?.timetable), events: list(data?.events) }
}

export const loadSaved = () => parseSaved(readLocal(KEY))

export const saveData = ({ timetable, events }) => writeLocal(KEY, JSON.stringify({ timetable, events }))
