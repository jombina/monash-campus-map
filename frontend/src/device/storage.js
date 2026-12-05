// localStorage access. Private mode or a full quota must never break the app,
// so every call fails quietly.
export function readLocal(key) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: the value just lasts for this page */
  }
}

export function removeLocal(key) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* storage unavailable */
  }
}
