import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_PLACES, LIBRARY_L1, LIBRARY_L3 } from '../data/places.js'
import { withLibraryEntrance } from '../state/libraryEntrance.js'
import { sampleRouteFor } from '../data/sampleRoutes.js'
import { withEntranceChoices } from './entranceChoices.js'

const list = withEntranceChoices(DEMO_PLACES)
const at = list.findIndex((p) => p.name === 'Library')
const [auto, l1, l3] = list.slice(at, at + 3)

test('the two entrances sit right under Library', () => {
  assert.deepEqual([l1.id, l3.id], [LIBRARY_L1.id, LIBRARY_L3.id])
})

test('an explicit entrance is not swapped by weather; plain Library is', () => {
  for (const w of ['Clear', 'Hot', 'Rain', 'Haze']) {
    assert.equal(withLibraryEntrance(l1, w).id, LIBRARY_L1.id)
    assert.equal(withLibraryEntrance(l3, w).id, LIBRARY_L3.id)
  }
  assert.equal(withLibraryEntrance(auto, 'Clear').id, LIBRARY_L1.id)
})

test('both entrances have saved routes', () => {
  for (const e of [l1, l3]) assert.ok(sampleRouteFor('1000776049', e.id))
})
