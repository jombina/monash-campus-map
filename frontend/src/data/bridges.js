// The only real bridges on campus, with their real level. Level 1 has none.
// Route text names a bridge only from this list, never from MazeMap or
// covered-way data alone (those tag roofed walkways as "bridges" too).
export const KNOWN_BRIDGES = [{ id: 'bridge-b6a-b7-l3', level: 3, label: 'Level 3 bridge' }]

export const knownBridge = (via) => {
  const id = typeof via === 'string' ? null : via?.id
  return KNOWN_BRIDGES.find((b) => b.id === id) ?? null
}
