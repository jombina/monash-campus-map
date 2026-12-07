// After this long on one Ask, tell the user it is still working.
export const STILL_THINKING_MS = 8000

// Calls onSlow once if not cancelled within ms. Returns the cancel function.
export function afterSlowWait(onSlow, ms = STILL_THINKING_MS) {
  const timer = setTimeout(onSlow, ms)
  return () => clearTimeout(timer)
}
