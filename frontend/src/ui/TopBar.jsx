import { motion } from 'motion/react'
import { UpcomingChip } from './Upcoming.jsx'
import { press } from './motion/presets.js'

const WEATHER = {
  Clear: { icon: 'wb_sunny', label: 'Clear' },
  Rain: { icon: 'rainy', label: 'Rain' },
  Haze: { icon: 'mist', label: 'Haze' },
  Hot: { icon: 'thermostat', label: 'Hot' },
}

// One glass bar: [weather chip] [Upcoming chip, remaining width] [search
// icon]. Fixed widths on the ends leave the Upcoming chip the rest, so it
// truncates the title (never the time). walkMinutes / weatherData feed the
// chip's leave-by line (leaveBy.js; the fetch lives in state, not here).
export default function TopBar({ upcoming, weather, onWeather, onUpcoming, upcomingOpen, onSearch, walkMinutes, weatherData }) {
  const w = WEATHER[weather] ?? WEATHER.Clear
  return (
    <header className="hud-enter glass-strong rounded-full min-h-[56px] pl-gutter-xs pr-gutter-xs py-gutter-xs flex items-center gap-gutter-xs">
      <motion.button
        {...press}
        type="button"
        onClick={onWeather}
        aria-label={`Weather: ${w.label}, tap to change`}
        className="btn-spring shrink-0 inline-flex items-center gap-gutter-icon min-h-[48px] px-gutter-md rounded-full bg-lavender/90 border border-white text-ink"
      >
        <span className="icon text-[20px] text-periwinkle-deep" aria-hidden="true">{w.icon}</span>
        <span className="text-label-md font-bold">{w.label}</span>
      </motion.button>

      <UpcomingChip items={upcoming} onToggle={onUpcoming} open={upcomingOpen} walkMinutes={walkMinutes} weatherData={weatherData} />

      <motion.button
        {...press}
        type="button"
        onClick={onSearch}
        aria-label="Search campus"
        className="btn-spring shrink-0 w-11 h-11 rounded-full bg-white/95 border border-white flex items-center justify-center text-periwinkle-deep"
      >
        <span className="icon text-[20px]" aria-hidden="true">search</span>
      </motion.button>
    </header>
  )
}
