// Weather named in a free-text question: 'Rain', 'Hot', or null. Rain wins
// when both are said, because getting wet is the worse surprise.
const RAIN = new Set(['hujan', 'rain', 'raining', 'rainy', 'basah', 'gerimis', 'lebat'])
const HOT = new Set(['panas', 'hot', 'sun', 'sunny', 'terik'])

const words = (text) => text.toLowerCase().replace(/['’]/g, '').match(/[a-z]+/g) ?? []

export function parseAskWeather(text) {
  const heard = words(text ?? '')
  if (heard.some((w) => RAIN.has(w))) return 'Rain'
  if (heard.some((w) => HOT.has(w))) return 'Hot'
  return null
}
