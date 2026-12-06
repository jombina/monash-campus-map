// Pure: Monash Malaysia room codes. A code is building digit(s), then floor
// digit, then room number — 6307 is building 6, Level 3, room 07; 4108 is
// building 4, Level 1; 9608 is building 9, floor 6 (data floor 6, signage
// Level 5). B6A and B6B share the building digit 6, so the floor digit alone
// cannot tell them apart; a 6-code needs its polygon's building to decide.

// Parse a room code into { building, floor, room }, or null when the code is
// not room-shaped. The building is the code's leading digit as "B<digit>".
export function parseRoomCode(code) {
  const hit = /^(\d)(\d)(\d{2,})$/.exec(String(code ?? '').trim())
  if (!hit) return null
  return { building: `B${Number(hit[1])}`, floor: Number(hit[2]), room: hit[3] }
}

// Parse a naming code — a room code, a partial-space code ("61-PS01" is
// building 6, Level 1) or a Link Deck code ("LD4-PS01" is the link, Level
// 4) — into { building, floor }, or null when the code names nothing.
// "Lift", "Stairs" and named rooms ("Mind Link") never name a leg.
export function parseNamingCode(code) {
  const room = parseRoomCode(code)
  if (room) return room
  const text = String(code ?? '').trim()
  const space = /^(\d)(\d)-/.exec(text)
  if (space) return { building: `B${Number(space[1])}`, floor: Number(space[2]), room: null }
  const link = /^LD(\d)-/.exec(text)
  if (link) return { building: 'LINK', floor: Number(link[1]), room: null }
  return null
}

// True when a room polygon's own code agrees with its building and floor:
// the code's building digit names the polygon's building (a 5-code names
// both B5 and B5A; a 6-code both B6A and B6B), and the code's floor digit is
// the polygon's floor.
export function codeMatches(poly) {
  const parsed = parseNamingCode(poly?.code)
  if (!parsed) return false
  if (poly.building === 'LINK') return parsed.building === 'LINK'
  if (!/^B\d/.test(String(poly.building ?? ''))) return false
  return String(poly.building).startsWith(parsed.building) && parsed.floor === poly.floor
}
