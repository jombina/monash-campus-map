import { snap } from '../../api/snapClient.js'
import { preparedSnap } from '../../data/fallbacks.js'
import { isSampleImage } from '../../prepared/match.js'
import { failureMessage } from '../failure.js'

// Snap: photo -> position, with tappable alternatives.

// live (User mode): a photo that can't be placed opens the picker.
export function makeSnapActions(dispatch, live) {
  const runSnap = async (photoFile) => {
    dispatch({ type: 'busy', busy: 'snap' })
    let res
    try {
      res = await snap(photoFile)
    } catch {
      res = !live && (await isSampleImage(photoFile)) ? preparedSnap() : { ok: false }
    }
    if (res.ok === false) {
      const message = failureMessage(res)
      dispatch({ type: 'fail', notice: live ? `${message.replace(/\.$/, '')}. Pick where you are.` : message })
      if (live) dispatch({ type: 'panel', panel: 'locate' })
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
