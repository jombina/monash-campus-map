// The only real bridges on campus, with their real level. Level 1 has none.
// Route text names a bridge only from this list, never from MazeMap or
// covered-way data alone (those tag roofed walkways as "bridges" too).
export const KNOWN_BRIDGES = [
  { id: 'bridge-b6a-b7-l3', level: 3, label: 'Level 3 bridge' },
  { id: 'bridge-b5-b3-l3', level: 3, label: 'Level 3 bridge', joins: ['B5', 'B3'], line: [[101.60087, 3.06415], [101.60106, 3.06415]] },
  { id: 'bridge-b5-b4-l5', level: 5, label: 'Level 5 bridge', joins: ['B5', 'B4'], line: [[101.60092, 3.06397], [101.60107, 3.06397]] },
  { id: 'link-deck-b5a-b6b-l3', level: 3, label: 'Level 3 Link Deck', joins: ['B6B', 'B5A'], line: [[101.60055, 3.06321], [101.60064, 3.06327]] },
]

export const knownBridge = (via) => {
  const id = typeof via === 'string' ? null : via?.id
  return KNOWN_BRIDGES.find((b) => b.id === id) ?? null
}
