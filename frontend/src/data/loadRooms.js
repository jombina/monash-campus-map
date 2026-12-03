let cache

export function loadRooms() {
  cache ??= import('./campusRooms.json').then((m) => m.default)
  return cache
}
