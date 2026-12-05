import { useCallback, useEffect, useRef, useState } from 'react'

// Live weather comes from useLiveWeather (built separately). Picked up via
// a glob so the build still passes before that file exists; until then
// User mode keeps the manual toggle only.
const found = import.meta.glob('./useLiveWeather.js', { eager: true })
const useLiveWeather = found['./useLiveWeather.js']?.useLiveWeather ?? (() => ({ data: null }))

// User mode: live weather sets the mode; a manual tap on the weather chip
// overrides it for the rest of the session. Demo mode: manual only, no calls.
export function useModeWeather({ live, setWeatherMode, cycleWeather }) {
  const manual = useRef(false)
  // The live line and its rain warning describe the live mode, not the override.
  const [overridden, setOverridden] = useState(false)
  const onMode = useCallback(
    (mode) => {
      if (!manual.current && mode) setWeatherMode(mode)
    },
    [setWeatherMode],
  )
  const { data } = useLiveWeather({ enabled: live, onMode }) ?? {}

  useEffect(() => {
    if (live && !manual.current && data?.mode) setWeatherMode(data.mode)
  }, [live, data, setWeatherMode])

  const onWeatherTap = useCallback(() => {
    manual.current = true
    setOverridden(true)
    cycleWeather()
  }, [cycleWeather])

  return { liveData: live && !overridden ? data ?? null : null, onWeatherTap }
}
