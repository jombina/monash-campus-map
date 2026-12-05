// The Library's entrance level is chosen by weather at routing time, so naming one level would mislead.
const CHIPS = { 1000774330: 'B7 · all levels' }

export const placeChip = (place) => (!place.fixedEntrance && CHIPS[place.id]) || place.sub
