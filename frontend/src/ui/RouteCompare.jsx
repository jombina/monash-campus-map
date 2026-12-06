import { motion } from 'motion/react'
import Sheet, { Pill } from './Sheet.jsx'
import { press, staggerItem, staggerList } from './motion/presets.js'
import { useCountTo } from './motion/useCountTo.js'
import { roundMetres, routeSummary, wholeMinutes } from './format/routeLabel.js'
import { placeName } from './format/placeName.js'

const HEADLINE = {
  Clear: 'Two ways to go',
  Rain: 'Hujan? Ikut sini.',
  Haze: 'Haze today, stay covered.',
  Hot: 'Panas! Stay in the shade.',
}

// Route comparison sheet: Covered vs Fastest cards. The covered card's
// open-air metres count down from the fastest route's value.
export default function RouteCompare({ options, chosen, weather, onChoose, destination, onClose, fromAsk, onSpeak }) {
  if (!options?.fastest) return null
  const rainy = weather !== 'Clear'
  const { fastest, covered } = options
  const headline = HEADLINE[weather] ?? HEADLINE.Clear
  const summary = routeSummary(options, { to: destination, weather })

  return (
    <Sheet label="Compare routes">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0 flex flex-col gap-gutter-xs">
          <span className="text-sheet-title font-extrabold text-ink">{headline}</span>
          {destination && <Pill icon="location_on" className="self-start max-w-full">{placeName(destination.name) ?? destination.name}</Pill>}
        </div>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 -mr-gutter-xs rounded-full flex items-center justify-center text-ink-2 shrink-0" aria-label="Close route options">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>

      {fromAsk && (
        <div className="rounded-lg bg-white/90 px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
          <p className="flex-1 text-label-lg font-bold text-ink">{summary}</p>
          {onSpeak && (
            <motion.button {...press} type="button" onClick={() => onSpeak(summary)} aria-label="Read reply aloud" className="w-11 h-11 rounded-full bg-lavender text-periwinkle-deep flex items-center justify-center shrink-0">
              <span className="icon text-[20px]" aria-hidden="true">volume_up</span>
            </motion.button>
          )}
        </div>
      )}

      <motion.div variants={staggerList} initial="hidden" animate="show" className="flex flex-col gap-gutter-sm">
        {covered && (
          <RouteCard
            kind="covered"
            option={covered}
            countFrom={fastest.openMetres}
            selected={chosen === 'covered'}
            badge={rainy ? 'Recommended' : null}
            onChoose={onChoose}
          />
        )}
        <RouteCard
          kind="fastest"
          option={fastest}
          countFrom={fastest.openMetres}
          selected={chosen === 'fastest'}
          badge={!rainy || !covered ? 'Recommended' : null}
          warn={rainy}
          onChoose={onChoose}
        />
      </motion.div>
    </Sheet>
  )
}

const CARD = {
  covered: { icon: 'umbrella', iconCls: 'bg-periwinkle-deep text-white', title: 'Covered' },
  fastest: { icon: 'directions_walk', iconCls: 'bg-coral/25 text-coral-ink', title: 'Fastest' },
}

function RouteCard({ kind, option, countFrom, selected, badge, warn, onChoose }) {
  const c = CARD[kind]
  const open = useCountTo(roundMetres(countFrom), roundMetres(option.openMetres), option)
  return (
    <motion.button
      variants={staggerItem}
      {...press}
      type="button"
      onClick={() => onChoose(kind)}
      aria-pressed={selected}
      className={`w-full min-h-[72px] rounded-lg px-gutter-md py-gutter-sm flex items-center gap-gutter-md text-left transition-colors ${selected ? 'bg-lavender/80 ring-2 ring-periwinkle' : 'bg-white/85'}`}
    >
      <span className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${c.iconCls}`}>
        <span className="icon text-[24px]" aria-hidden="true">{c.icon}</span>
      </span>
      <span className="min-w-0 flex-1 flex flex-col">
        <span className="flex items-center gap-gutter-xs">
          <span className="text-label-md font-bold text-ink-2">{c.title}</span>
          {badge && <span className="px-gutter-sm rounded-full bg-mint text-label-sm font-bold text-success">{badge}</span>}
        </span>
        <span className="text-sheet-title font-extrabold text-ink tabular-nums whitespace-nowrap">
          {wholeMinutes(option.minutes)} min · <span className={open > 0 && warn ? 'text-coral-ink' : ''}>{roundMetres(open)} m open</span>
        </span>
      </span>
    </motion.button>
  )
}
