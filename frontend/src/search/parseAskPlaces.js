// Pull start/destination places out of a free-text question. Only places
// the user actually names are returned; nothing is assumed.
const ALIASES = {
  1000776049: ['auditorium 2', 'aud 2', 'aud2'],
  1000775194: ['auditorium 1', 'aud 1', 'aud1'],
  1000774330: ['library', 'lib'],
  1000772258: ['exam hall', 'mmdac'],
  1000774027: ['active learning'],
  1001017082: ['health', 'wellness', 'clinic'],
  1000770864: ['badminton', 'sports centre'],
  1001888933: ['sports field', 'field'],
  1001888932: ['multi-purpose court', 'court'],
  1222980: ['western car park'],
  1222981: ['northern car park'],
}

const escape = (s) => s.replace(/[^a-z0-9 ]/g, (c) => '\\' + c)

function mentions(text, places) {
  const q = ` ${text.toLowerCase()} `
  const hits = []
  for (const p of places) {
    const names = [p.name.toLowerCase(), ...(ALIASES[p.id] ?? [])]
    for (const n of names) {
      const m = new RegExp(`[^a-z0-9]${escape(n)}[^a-z0-9]`).exec(q)
      if (m) {
        hits.push({ place: p, at: m.index })
        break
      }
    }
  }
  return hits.sort((a, b) => a.at - b.at)
}

export function parseAskPlaces(text, places) {
  if (!text?.trim()) return { from: null, to: null }
  const hits = mentions(text, places)
  const fromIdx = text.toLowerCase().search(/\b(from|dari)\b/)
  const from = fromIdx >= 0 ? (hits.find((h) => h.at >= fromIdx) ?? null) : null
  const to = hits.find((h) => h !== from) ?? null
  return { from: from?.place ?? null, to: to?.place ?? null }
}

// Places matching a search box: substring first, else any word of 3+ letters.
export function matchPlaces(places, query) {
  const q = query.trim().toLowerCase()
  if (!q) return places
  const direct = places.filter((p) => p.name.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q))
  if (direct.length) return direct
  const named = mentions(q, places).map((h) => h.place)
  if (named.length) return named
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3)
  return places.filter((p) => words.some((w) => p.name.toLowerCase().includes(w)))
}
