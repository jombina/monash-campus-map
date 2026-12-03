const BUILDING = /\b(?:block|blok|bangunan|building|bldg|bld|b)\s*(\d{1,2})[a-z]?\b/
const FLOOR = /\b(?:level|lvl|lv|floor|flr|tingkat|tkt|aras|l)\s*(\d{1,2})\b/
const ROOM = /\b(?:room|rm|bilik|kelas|class|lt|lecture theatre)\s*(?:no\.?\s*)?(m?\d{1,4}[a-z]?)\b/
const CODE = /\b(m?\d{4}[a-z]?)\b/
const DASHED = /\b(\d{1,2})\s*[-./ ]\s*(\d)\s*[-./ ]\s*(\d{1,2})\b/

// Words people add around a room in English, Malay or Manglish that never name a room.
const FILLER = new Set('where is the at ah lah leh meh lor wei weh kat mana dekat di nak pergi go to how do i want my la ya eh got which tu ni one find show me bro sis can you pls please tolong cari jalan way get there here near nearest room bilik kelas class level floor block blok tingkat aras building'.split(' '))

const pad2 = (n) => String(n).padStart(2, '0')

export function parseRoomQuery(text) {
  const q = text.toLowerCase().replace(/[?!,]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!q) return null

  const dashed = q.match(DASHED)
  if (dashed) return { code: `${dashed[1]}${dashed[2]}${pad2(dashed[3])}` }

  const b = q.match(BUILDING)?.[1]
  const f = q.match(FLOOR)?.[1]
  const r = q.match(ROOM)?.[1]
  if (r && /^m?\d{4}[a-z]?$/.test(r)) return { code: r.toUpperCase() }
  if (b && f && r) return { code: `${b}${f}${pad2(r)}` }

  const code = q.match(CODE)?.[1]
  if (code) return { code: code.toUpperCase() }

  const words = q.split(' ').filter((w) => w.length > 2 && !FILLER.has(w) && !/^\d+$/.test(w))
  return words.length ? { words } : null
}
