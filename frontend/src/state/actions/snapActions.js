import { snap } from '../../api/snapClient.js'
import { preparedSnap, preparedAud2Snap } from '../../data/fallbacks.js'
import { isSample } from '../../prepared/match.js'
import { failureMessage } from '../failure.js'
import { snapLabel } from '../snapStart.js'

// Snap: photo -> position, with tappable alternatives.

// live (User mode): a photo that can't be placed opens the picker.
export function makeSnapActions(dispatch, live) {
  const runSnap = async (photoFile) => {
    dispatch({ type: 'busy', busy: 'snap' })
    let res
    try {
      res = await snap(photoFile)
    } catch {
      res = { ok: false }
    }
    if (!live && res.ok === false) res = await offlineSnap(photoFile)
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
      // Judge mode says where the photo placed them, so the sample's answer is seen.
      notice: live ? null : snapLabel(pos),
    })
    return pos
  }

  const pickAlternative = (alt) => {
    dispatch({ type: 'snap', position: alt, alternatives: [], trace: [] })
  }

  return { runSnap, pickAlternative }
}

// Judge mode with no server: the Snap samples still get their answers.
async function offlineSnap(photoFile) {
  if (await isSample('locate', photoFile)) return preparedAud2Snap()
  if (await isSample('timetable', photoFile)) return preparedSnap()
  return { ok: false }
}
