// One shared place-name formatter: whatever names a place arrives under
// (stored place, room code, unit-coded class room, map label), the UI shows
// it clean. IDs and stored names are never changed — only what is displayed.

const LEVEL = /^(L\d+|Level \d+)$/i
// Room-shaped part: a unit-coded venue ("MA_Tutorial_6423",
// "MA_Active Learning Classroom") that needs its prefix dropped and its
// underscores spaced. Plain names pass through.
const cleanPart = (part) => {
  if (part == null) return null
  const text = String(part).replace(/^[A-Z]{2,}_/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
  return text || null
}

const isCoded = (part) => /^[A-Z]{2,}_/.test(String(part))

// "6A · L4 · MA_Tutorial_6423" -> "Tutorial 6423 · Level 4";
// "MA_Active Learning Classroom" -> "Active Learning Classroom".
// An already clean line ("B6A · Level 3", "6A · L3") passes through as it is.
export function placeName(raw) {
  if (raw == null) return null
  const parts = String(raw)
    .split(/\s*[·|,]\s*/)
    .filter(Boolean)
  if (parts.length <= 1) return cleanPart(parts[0]) ?? null

  // A unit-coded venue: the coded part is the room, the level rides along.
  const coded = parts.find((p) => isCoded(p))
  if (coded) {
    const level = parts.find((p) => LEVEL.test(p))
    const clean = cleanPart(coded)
    if (level && clean) return `${clean} · Level ${level.replace(/^L(?:evel)?\s*/i, '')}`
    return clean ?? null
  }
  // Already clean: only prefixes and underscores are tidied.
  return parts.map((p) => cleanPart(p) ?? p).join(' · ')
}

// A place's sub line, same rule.
export const placeSub = placeName
