import { pickInitialMode, isUserMode } from './mode.js'
import { readLocal, writeLocal, removeLocal } from '../device/storage.js'
import { readQueryParam, dropQueryParam } from '../device/pageUrl.js'
import { setSimulatedPosition } from '../device/position.js'
import { setBundledRoutes } from '../api/routeSource.js'

// Mode persistence (localStorage + ?mode= link) and switching the device
// layer to match. No UI here.
const KEY = 'naung.mode'
const PARAM = 'mode'

export function activateMode(mode) {
  setSimulatedPosition(!isUserMode(mode))
  setBundledRoutes(!isUserMode(mode))
}

export function loadInitialMode() {
  const mode = pickInitialMode(readQueryParam(PARAM), readLocal(KEY))
  if (mode) writeLocal(KEY, mode)
  activateMode(mode)
  return mode
}

export function saveMode(mode) {
  writeLocal(KEY, mode)
  activateMode(mode)
}

export function clearMode() {
  removeLocal(KEY)
  dropQueryParam(PARAM)
  activateMode(null)
}
