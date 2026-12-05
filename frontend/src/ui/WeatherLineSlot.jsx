// Places the live WeatherLine (built separately) when it exists; a glob
// keeps the build passing before the file lands.
const found = import.meta.glob('./WeatherLine.jsx', { eager: true })
const mod = found['./WeatherLine.jsx']
const WeatherLine = mod?.default ?? mod?.WeatherLine ?? null

export default function WeatherLineSlot({ data }) {
  if (!WeatherLine || !data?.line) return null
  return <WeatherLine data={data} />
}
