import { useCallback, useEffect, useRef, useState } from 'react'
import { FOLLOW_LIVE, MANUAL, followsLive, modeOnReturn, weatherChangedNotice } from './weatherOverride.js'

// Live weather comes from useLiveWeather (built separately). Picked up via
// a glob so the build still passes before that file exists; until then
// User mode keeps the manual toggle only.
const found = import.meta.glob('./useLiveWeather.js', { eager: true })
const useLiveWeather = found['./useLiveWeather.js']?.useLiveWeather ?? (() => ({ data: null }))

// User mode: live weather sets the mode; a manual tap on the weather chip
// overrides it for the rest of the session. Demo mode: manual only, no calls.
export function useModeWeather({ live, setWeatherMode, cycleWeather, notify }) {
  const source = useRef(FOLLOW_LIVE)
  // The live line and its rain warning describe the live mode, not the override.
  const [overridden, setOverridden] = useState(false)
  const seen = useRef(false)
  const onMode = useCallback(
    (mode) => {
      if (!followsLive(source.current, mode)) return
      setWeatherMode(mode)
      // The first reading is the starting state, not a change worth announcing.
      if (seen.current) notify?.(weatherChangedNotice(mode))
      seen.current = true
    },
    [setWeatherMode, notify],
  )
  const { data } = useLiveWeather({ enabled: live, onMode }) ?? {}

  useEffect(() => {
    if (live && followsLive(source.current, data?.mode)) setWeatherMode(data.mode)
  }, [live, data, setWeatherMode])

  const onWeatherTap = useCallback(() => {
    source.current = MANUAL
    setOverridden(true)
    cycleWeather()
  }, [cycleWeather])

  const goLive = useCallback(() => {
    source.current = FOLLOW_LIVE
    setOverridden(false)
    const mode = modeOnReturn(data)
    if (mode) setWeatherMode(mode)
  }, [data, setWeatherMode])

  return { liveData: live && !overridden ? data ?? null : null, onWeatherTap, goLive, canGoLive: live && overridden }
}
