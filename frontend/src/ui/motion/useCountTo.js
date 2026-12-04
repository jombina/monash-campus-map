import { useEffect, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'

// Number that counts from `from` to `to` once per key change (e.g. open-air
// metres dropping from the fastest route to the covered one).
export function useCountTo(from, to, key, duration = 0.9) {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(reduce ? to : from)
  useEffect(() => {
    if (reduce || from === to) {
      setValue(to)
      return undefined
    }
    const controls = animate(from, to, { duration, ease: [0.22, 1, 0.36, 1], onUpdate: setValue })
    return () => controls.stop()
  }, [from, to, key, duration, reduce])
  return value
}
