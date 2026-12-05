// App modes (pure). Demo mode is simulated and never calls live services;
// User mode is for campus testing with live weather, GPS and usage logging.
export const MODES = {
  demo: { id: 'demo', title: 'Demo mode', short: 'Demo', subtitle: 'For judges', badge: 'Demo · For judges', icon: 'play_circle' },
  user: { id: 'user', title: 'User mode', short: 'User', subtitle: 'Real campus testing', badge: 'User · Live', icon: 'my_location' },
}

export function parseMode(value) {
  const v = String(value ?? '').trim().toLowerCase()
  return v in MODES ? v : null
}

// A ?mode= link wins over the remembered choice; neither means show the entry.
export function pickInitialMode(urlValue, storedValue) {
  return parseMode(urlValue) ?? parseMode(storedValue)
}

export const isUserMode = (mode) => mode === 'user'
