import { snap, snapFallback } from '../../api/snapClient.js'

// Snap: photo -> position, with tappable alternatives.

// live (User mode): never place the student at the sample spot; let them pick.
export function makeSnapActions(dispatch, live) {
  const runSnap = async (photoFile) => {
    dispatch({ type: 'busy', busy: 'snap' })
    let res
    try {
      res = await snap(photoFile)
    } catch {
      res = snapFallback()
    }
    if (live && (res.fallback || res.trace?.some((t) => t.step === 'fallback'))) {
      dispatch({ type: 'fail', notice: "Couldn't place that photo. Pick where you are." })
      dispatch({ type: 'panel', panel: 'locate' })
      return null
    }
    const pos = res.position
      ? { ...res.position, lng: res.position.lng ?? res.position.lon }
      : null
    if (!pos) {
      dispatch({ type: 'fail', notice: res.message ?? 'Could not place that photo — try a room door or landmark.' })
      return null
    }
    const alts = (res.candidates ?? []).slice(1, 3)
    dispatch({
      type: 'snap',
      position: pos,
      alternatives: alts,
      trace: res.trace ?? [],
    })
    return pos
  }

  const pickAlternative = (alt) => {
    dispatch({ type: 'snap', position: alt, alternatives: [], trace: [] })
  }

  return { runSnap, pickAlternative }
}
