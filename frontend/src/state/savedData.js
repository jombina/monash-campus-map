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
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
  return { timetable: list(data?.timetable), events: list(data?.events), classEdits: obj(data?.classEdits), unread: list(data?.unread) }
}

export const loadSaved = () => parseSaved(readLocal(KEY))

export const saveData = ({ timetable, events, classEdits, unread }) =>
  writeLocal(KEY, JSON.stringify({ timetable, events, classEdits, unread }))
