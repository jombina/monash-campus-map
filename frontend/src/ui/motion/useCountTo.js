import { useEffect, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'

// Number that counts from `from` to `to` once per key change (e.g. open-air
// metres dropping from the fastest route to the covered one).
export function useCountTo(from, to, key, duration = 0.9) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? to : from)
  useEffect(() => {
    // Hidden or automated tabs may never draw a frame, so the count would stay on `from`.
    if (typeof document !== 'undefined' && document.hidden) { setValue(to); return }
    const controls = animate(from, to, { duration: reduce || from === to ? 0 : duration, ease: [0.22, 1, 0.36, 1], onUpdate: setValue })
    const settle = setTimeout(() => setValue(to), duration * 1000 + 100)
    return () => { controls.stop(); clearTimeout(settle) }
  }, [from, to, key, duration, reduce])
  return value
}
