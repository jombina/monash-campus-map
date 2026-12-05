import { CANTEEN } from '../data/places.js'

// User mode's place list has no Canteen entry of its own.
export const withCanteen = (places) => (places.some((p) => p.id === CANTEEN.id) ? places : [...places, CANTEEN])
