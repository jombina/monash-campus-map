import { LIBRARY_L1, LIBRARY_L3 } from '../data/places.js'

// Explicit entrances sit under "Library"; fixedEntrance keeps the weather rule off them.
// The Level 3 one shares Library's POI id, so each needs its own list key.
const ENTRANCES = [
  { ...LIBRARY_L1, key: 'library-l1', name: 'Library Entrance, Level 1', fixedEntrance: true },
  { ...LIBRARY_L3, key: 'library-l3', name: 'Library Entrance, Level 3', sub: 'B7 · via the bridge', fixedEntrance: true },
]

export function withEntranceChoices(places) {
  return places.flatMap((p) => (p.id === LIBRARY_L3.id ? [p, ...ENTRANCES] : [p]))
}
