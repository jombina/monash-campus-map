import { motion } from 'motion/react'
import { press } from './motion/presets.js'

const WEATHER = {
  Clear: { icon: 'wb_sunny', label: 'Clear' },
  Rain: { icon: 'rainy', label: 'Rain' },
  Haze: { icon: 'mist', label: 'Haze' },
  Hot: { icon: 'thermostat', label: 'Hot' },
}

// One glass bar with three buttons only: weather, classes (count badge on
// the calendar's corner, opens the Upcoming list), search. The next class
// and the answer live in the next-up card below, not in the bar.
export default function TopBar({ weather, onWeather, onLive, liveOn, count, onClasses, classesOpen, onSearch }) {
  const w = WEATHER[weather] ?? WEATHER.Clear
  return (
    <header className="hud-enter glass-strong rounded-full min-h-[56px] px-gutter-xs py-gutter-xs flex items-center gap-gutter-xs">
      <motion.button
        {...press}
        type="button"
        onClick={onWeather}
        aria-label={`Weather: ${w.label}, tap to change`}
        className="btn-spring shrink-0 inline-flex items-center gap-gutter-icon min-h-[48px] px-gutter-md rounded-full bg-lavender/90 border border-white text-ink"
      >
        <span className="icon text-[20px] text-periwinkle-deep" aria-hidden="true">{w.icon}</span>
        {liveOn && <span className="w-2 h-2 shrink-0 rounded-full bg-success" aria-hidden="true" />}
        <span className="text-label-md font-bold">{liveOn ? `Live · ${w.label}` : w.label}</span>
      </motion.button>

      {onLive && (
        <motion.button
          {...press}
          type="button"
          onClick={onLive}
          aria-label="Back to live weather"
          className="btn-spring shrink-0 inline-flex items-center gap-gutter-icon min-h-[48px] px-gutter-sm rounded-full bg-white/95 border border-white text-periwinkle-deep"
        >
          <span className="icon text-[18px]" aria-hidden="true">sensors</span>
          <span className="text-label-sm font-bold">Back to live</span>
        </motion.button>
      )}

      <span className="flex-1" />

      <motion.button
        {...press}
        type="button"
        onClick={onClasses}
        aria-label={count ? `Classes, ${count} ${count === 1 ? 'class' : 'classes'}` : 'Add your timetable'}
        aria-expanded={classesOpen}
        className="btn-spring shrink-0 w-12 h-12 rounded-full bg-lavender/90 border border-white flex items-center justify-center text-periwinkle-deep"
      >
        <span className="relative inline-flex">
          <span className="icon text-[22px]" aria-hidden="true">{count ? 'event_upcoming' : 'calendar_add_on'}</span>
          {count > 0 && <span className="count-badge count-badge-corner" aria-hidden="true">{count}</span>}
        </span>
      </motion.button>

      <motion.button
        {...press}
        type="button"
        onClick={onSearch}
        aria-label="Search campus"
        className="btn-spring shrink-0 w-12 h-12 rounded-full bg-white/95 border border-white flex items-center justify-center text-periwinkle-deep"
      >
        <span className="icon text-[20px]" aria-hidden="true">search</span>
      </motion.button>
    </header>
  )
}
