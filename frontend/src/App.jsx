import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import CampusMap from './map/CampusMap.jsx'
import TopBar from './ui/TopBar.jsx'
import NextClassCard from './ui/NextClassCard.jsx'
import ActionPill from './ui/ActionPill.jsx'
import PlacePicker from './ui/PlacePicker.jsx'
import ThisWeekSheet from './ui/ThisWeekSheet.jsx'
import SnapSheet, { TimetableResult } from './ui/SnapSheet.jsx'
import AskSheet from './ui/AskSheet.jsx'
import RouteCompare from './ui/RouteCompare.jsx'
import StepSheet from './ui/StepSheet.jsx'
import EventsSheet, { EventMiniCard } from './ui/EventsSheet.jsx'
import ClarifyCard from './ui/ClarifyCard.jsx'
import Toast from './ui/Toast.jsx'
import StartPicker from './ui/StartPicker.jsx'
import { canSpeak, speak } from './device/speech.js'
import { useTrip, traceChips } from './state/useTrip.js'
import { radarVisible } from './state/radarVisible.js'
import { findPlace } from './data/places.js'
import { APP_NAME } from './config.js'

// Sheet priority: only one bottom sheet shows at a time.
export default function App() {
  const trip = useTrip()
  const [sheet, setSheet] = useState(null) // null | 'snap' | 'ask' | 'week' | 'search' | 'events'
  const [askPhase, setAskPhase] = useState(null) // null | 'listening' | 'thinking' | 'answer'
  const [clarify, setClarify] = useState(null) // {question, draft, known}
  const [timetablePreview, setTimetablePreview] = useState(null)
  const undoRef = useRef(0)
  const [focusPin, setFocusPin] = useState(null)
  // Steps show only after a route card is picked for the current options.
  const [walkingFor, setWalkingFor] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [pendingAsk, setPendingAsk] = useState(null) // { to, answer } while asking where the user is
  const walking = walkingFor !== null && walkingFor === trip.options

  // page title follows APP_NAME
  useEffect(() => {
    document.title = APP_NAME
  }, [])

  const arrived = trip.steps?.length > 0 && trip.stepIndex >= trip.steps.length - 1

  // ----- timetable flow -----
  const runTimetable = useCallback(
    async (payload, draft) => {
      const res = await trip.sendTimetable(payload, draft)
      if (res.needsClarification) {
        setClarify({
          question: res.clarification?.question ?? 'Some details are missing — what are they?',
          draft: JSON.stringify(res.draft ?? res.items ?? []),
          known: knownFrom(res.draft ?? res.items ?? []),
        })
        return
      }
      setClarify(null)
      trip.applyTimetable(res)
      setTimetablePreview(res.items ?? [])
    },
    [trip],
  )

  const answerClarify = useCallback(
    async (answer) => {
      if (!clarify) return
      await runTimetable({ draft: clarify.draft, followUp: answer }, true)
    },
    [clarify, runTimetable],
  )

  // ----- event flow -----
  const runEvent = useCallback(
    async (payload) => {
      const res = await trip.sendEvent(payload)
      if (res.needsClarification) {
        setClarify({
          question: res.clarification?.question ?? 'Some event details are missing — what are they?',
          draft: JSON.stringify(res.draft ?? res.items ?? []),
          known: knownFrom(res.draft ?? res.items ?? []),
        })
        return
      }
      setClarify(null)
      await trip.ensureEvents()
      setSheet('events')
    },
    [trip],
  )

  // ----- ask flow -----
  const startAsk = useCallback(() => {
    setSheet('ask')
    setAskPhase('listening')
  }, [])

  // Ask never picks a route for the user: it ends in RouteCompare, the
  // "where are you" picker, or place search prefilled with their words.
  const afterAsk = useCallback((r) => {
    setAskPhase(null)
    if (r.status === 'needStart') {
      setPendingAsk({ to: r.to, answer: r.answer })
      setSheet('start')
    } else if (r.status === 'needPlace') {
      setSearchQuery(r.text ?? '')
      setSheet('search')
    } else {
      setSheet(null)
    }
  }, [])

  const finishListening = useCallback(async () => {
    setAskPhase('thinking')
    afterAsk(await trip.runAsk({ text: '' }))
  }, [trip, afterAsk])

  const askText = useCallback(
    async (text) => {
      if (!text?.trim()) return
      setSheet('ask')
      setAskPhase('thinking')
      afterAsk(await trip.runAsk({ text }))
    },
    [trip, afterAsk],
  )

  const pickStart = useCallback(
    async (start) => {
      if (!pendingAsk) return
      setSheet(null)
      afterAsk(await trip.routeAsk(start, pendingAsk.to, pendingAsk.answer))
      setPendingAsk(null)
    },
    [trip, pendingAsk, afterAsk],
  )

  // ----- routing helpers -----
  const routeTo = useCallback(
    async (fromPlace, toPlace) => {
      const r = await trip.planFromTo(fromPlace, toPlace)
      if (!r.ok) return
      setSheet(null)
    },
    [trip],
  )

  const routeToClass = useCallback(
    async (cls) => {
      setSheet(null)
      setFocusPin(null)
      const dest = findPlace(cls.room) ?? (cls.lat ? { name: cls.room, sub: `${cls.building ?? ''} · Level ${cls.level ?? '?'}`, lat: cls.lat, lng: cls.lng, level: cls.level, building: cls.building } : null)
      if (dest) setFocusPin(dest)
      await trip.planToClass(cls)
    },
    [trip],
  )

  const snapDestination = useCallback(
    async (text) => {
      const dest = findPlace(text)
      if (!dest) {
        setSheet('search')
        return
      }
      setSheet(null)
      // from the snapped position to the destination place
      await trip.planFromTo(null, dest)
    },
    [trip],
  )

  const onEventTap = useCallback((ev) => trip.setEventMini(ev), [trip])

  const tickStep = useCallback(() => {
    undoRef.current = trip.stepIndex
    trip.tickStep()
  }, [trip])

  const weatherSweep = trip.weatherSweep
  const radarOn = radarVisible(trip.weather, walking)

  return (
    <main className="relative h-full w-full max-w-[390px] mx-auto overflow-hidden flex flex-col bg-canvas">
      {/* map + weather tint */}
      <div className="absolute inset-0 z-0">
        <CampusMap
          path={trip.path}
          altPath={walking ? null : trip.altPath}
          steps={trip.steps}
          stepIndex={trip.stepIndex}
          arrived={arrived}
          from={trip.from}
          to={trip.to}
          runId={trip.runId}
          focusPin={focusPin}
          events={sheet === 'events' ? [] : trip.events}
          onEventTap={onEventTap}
          snapPosition={trip.snapPosition}
          radarOn={radarOn}
        />
        <div key={weatherSweep} className={`weather-tint pointer-events-none absolute inset-0 tint-${trip.weather.toLowerCase()}`} />
        {weatherSweep > 0 && <div key={`sweep-${weatherSweep}`} className="weather-sweep pointer-events-none absolute inset-0" />}
        {trip.weather === 'Rain' && <RainOverlay />}
      </div>

      {/* top HUD */}
      <div className="relative z-20 px-gutter-lg pt-gutter-md flex flex-col gap-gutter-sm">
        <TopBar
          nextClass={trip.nextClass}
          timetable={trip.timetable}
          weather={trip.weather}
          onWeather={trip.cycleWeather}
          onSearch={() => setSheet('search')}
          onClass={() => routeToClass(trip.nextClass)}
          onSnap={() => setSheet('snap')}
        />
        <NextClassCard nextClass={trip.nextClass} onTap={() => routeToClass(trip.nextClass)} />

        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={() => setSheet('week')}
            aria-label="This week remaining classes"
            className="btn-spring relative w-11 h-11 rounded-full glass-strong flex items-center justify-center text-periwinkle-deep"
          >
            <span className="icon text-[22px]" aria-hidden="true">checklist</span>
            {trip.timetable?.length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-coral border border-white flex items-center justify-center text-label-sm font-semibold text-ink tabular-nums">
                {trip.timetable.length}
              </span>
            )}
          </button>
          {trip.events?.length > 0 && (
            <button
              type="button"
              onClick={() => setSheet('events')}
              aria-label="Campus events"
              className="btn-spring w-11 h-11 rounded-full glass-strong flex items-center justify-center text-steel"
            >
              <span className="icon text-[22px]" aria-hidden="true">event</span>
            </button>
          )}
        </div>

        <AnimatePresence>
        {trip.eventMini && (
          <EventMiniCard
            event={trip.eventMini}
            onRoute={() => {
              setFocusPin(null)
              trip.planToEvent(trip.eventMini)
              trip.setEventMini(null)
            }}
            onClose={() => trip.setEventMini(null)}
          />
        )}
        </AnimatePresence>
      </div>

      {/* toast */}
      <div className="relative z-20 mt-auto pb-gutter-sm">
        <AnimatePresence>{trip.notice && <Toast key={trip.notice}>{trip.notice}</Toast>}</AnimatePresence>
      </div>

      {/* bottom: floating pill + active sheet */}
      <div className="relative z-20 flex flex-col gap-gutter-sm">
        {(sheet || trip.options || timetablePreview) && (
          <div className="px-gutter-sm">
            <AnimatePresence mode="wait">
            {sheet === 'search' && (
              <PlacePicker key="search" initialQuery={searchQuery} places={trip.places} snapPosition={trip.snapPosition} onGo={routeTo} onClose={() => { setSheet(null); setSearchQuery('') }} />
            )}
            {sheet === 'start' && (
              <StartPicker key="start" places={trip.places} destination={pendingAsk?.to} onPick={pickStart} onClose={() => setSheet(null)} />
            )}
            {sheet === 'week' && <ThisWeekSheet key="week" classes={trip.timetable} onPick={routeToClass} onClose={() => setSheet(null)} />}
            {sheet === 'snap' && (
              <div key="snap">
                <SnapSheet
                  busy={trip.busy}
                  onTimetablePhoto={(photo) => runTimetable({ photo })}
                  onTimetableText={(text, sample) => runTimetable(sample ? {} : { text })}
                  onEvent={runEvent}
                  onSnapLocation={async (photo) => {
                    await trip.runSnap(photo)
                  }}
                  snapPosition={trip.snapPosition}
                  snapAlternatives={trip.snapAlternatives}
                  onPickAlternative={trip.pickAlternative}
                  onDestination={snapDestination}
                  onClose={() => setSheet(null)}
                />
                {timetablePreview?.length > 0 && (
                  <div className="mt-gutter-sm flex flex-col gap-gutter-sm">
                    <TimetableResult items={timetablePreview} busy={trip.busy} onRoute={routeToClass} />
                  </div>
                )}
                {clarify && (
                  <div className="mt-gutter-sm">
                    <ClarifyCard question={clarify.question} known={clarify.known} onAnswer={answerClarify} />
                  </div>
                )}
              </div>
            )}
            {sheet === 'ask' && (
              <AskSheet
                key="ask"
                phase={askPhase}
                answer={trip.askAnswer}
                chips={traceChips(trip.trace)}
                onDone={finishListening}
                onAskText={askText}
                onClose={() => {
                  setSheet(null)
                  setAskPhase(null)
                }}
              />
            )}
            {sheet === 'events' && (
              <EventsSheet
                key="events"
                events={trip.events}
                onPick={(ev) => {
                  setSheet(null)
                  setFocusPin(ev.lat ? ev : null)
                  trip.setEventMini(ev)
                }}
                onClose={() => setSheet(null)}
              />
            )}
            {!sheet && walking && trip.steps?.length > 0 ? (
              <StepSheet
                key="steps"
                steps={trip.steps}
                stepIndex={trip.stepIndex}
                onTick={tickStep}
                onRewind={trip.rewindStep}
                onUndo={() => trip.setStep(undoRef.current)}
                destination={trip.to}
              />
            ) : (
              !sheet && trip.options && (
                <RouteCompare
                  key="compare"
                  options={trip.options}
                  chosen={trip.chosen}
                  weather={trip.weather}
                  destination={trip.to}
                  onChoose={(kind) => {
                    trip.chooseRoute(kind)
                    setWalkingFor(trip.options)
                  }}
                  onClose={() => trip.setNotice(null)}
                  fromAsk={!!trip.askAnswer && trip.askAnswer.options === trip.options}
                  onSpeak={canSpeak(trip.askAnswer?.audioUrl) ? (text) => speak(text, trip.askAnswer?.audioUrl) : null}
                />
              )
            )}
            </AnimatePresence>
          </div>
        )}

        <ActionPill onSnap={() => setSheet('snap')} onAsk={startAsk} busy={trip.busy} listening={askPhase === 'listening'} />
      </div>
    </main>
  )
}

// Known/missing summary for the clarification card: unit codes + whatever
// fields are already filled.
function knownFrom(items) {
  const out = []
  for (const it of items ?? []) {
    const unit = it.unitCode ?? it.eventName ?? 'Item'
    const fields = [it.room ?? it.venue, it.day ?? it.date, it.startTime ?? it.time].filter(Boolean)
    out.push(`${unit}: ${fields.join(' · ')}`)
    if (out.length >= 3) break
  }
  return out
}

// Light diagonal rain streaks around the edges while Rain is on.
function RainOverlay() {
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" viewBox="0 0 390 844" fill="none" aria-hidden="true">
      <line x1="58" y1="165" x2="50" y2="195" stroke="rgba(108,140,255,0.62)" strokeWidth="1.8" strokeLinecap="round" className="rain-fast" />
      <line x1="126" y1="150" x2="118" y2="184" stroke="rgba(61,92,224,0.44)" strokeWidth="1.6" strokeLinecap="round" className="rain-med" />
      <line x1="214" y1="158" x2="206" y2="190" stroke="rgba(108,140,255,0.6)" strokeWidth="1.8" strokeLinecap="round" className="rain-slow" />
      <line x1="298" y1="168" x2="290" y2="198" stroke="rgba(61,92,224,0.42)" strokeWidth="1.6" strokeLinecap="round" className="rain-fast" />
      <line x1="354" y1="185" x2="346" y2="217" stroke="rgba(108,140,255,0.58)" strokeWidth="1.8" strokeLinecap="round" className="rain-med" />
      <line x1="28" y1="255" x2="20" y2="289" stroke="rgba(108,140,255,0.6)" strokeWidth="1.8" strokeLinecap="round" className="rain-med" />
      <line x1="368" y1="305" x2="360" y2="339" stroke="rgba(108,140,255,0.62)" strokeWidth="1.8" strokeLinecap="round" className="rain-slow" />
      <line x1="374" y1="470" x2="366" y2="502" stroke="rgba(61,92,224,0.44)" strokeWidth="1.6" strokeLinecap="round" className="rain-fast" />
    </svg>
  )
}
