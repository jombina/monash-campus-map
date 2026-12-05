let cache

export function loadPoiIndex() {
  cache ??= import('./poiIndex.json').then((m) => m.default)
  return cache
}
