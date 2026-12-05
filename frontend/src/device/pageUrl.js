// Query-string access for the current page (?mode=demo|user).
export function readQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name)
}

export function dropQueryParam(name) {
  const url = new URL(window.location.href)
  if (!url.searchParams.has(name)) return
  url.searchParams.delete(name)
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
}
