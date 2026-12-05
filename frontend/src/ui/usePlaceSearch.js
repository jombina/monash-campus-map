import { useEffect, useMemo, useState } from 'react'
import { loadPoiIndex } from '../data/loadPoiIndex.js'
import { withCanteen } from '../search/withCanteen.js'
import { searchPlaces } from '../search/searchPlaces.js'
import { withEntranceChoices } from '../search/entranceChoices.js'

// A picker's list. searchAll (User mode) adds every named point on campus.
export function usePlaceSearch(places, query, searchAll) {
  const [rows, setRows] = useState(null)

  useEffect(() => {
    if (searchAll) loadPoiIndex().then(setRows)
  }, [searchAll])

  return useMemo(() => searchPlaces(withEntranceChoices(searchAll ? withCanteen(places) : places), searchAll ? rows : null, query), [places, rows, query, searchAll])
}
