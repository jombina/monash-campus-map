import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import CampusMap from './map/CampusMap.jsx'
import TopBar from './ui/TopBar.jsx'
import { UpcomingList } from './ui/Upcoming.jsx'
import { LocateButton, LocateSheet } from './ui/LocateButton.jsx'
import ActionPill from './ui/ActionPill.jsx'
import PlacePicker from './ui/PlacePicker.jsx'
import ClassEditFlow from './ui/ClassEditFlow.jsx'
import { draftFromUnread } from './state/classes.js'
import SnapSheet from './ui/SnapSheet.jsx'
import AskSheet from './ui/AskSheet.jsx'
import RouteCompare from './ui/RouteCompare.jsx'
import StepSheet from './ui/StepSheet.jsx'
import ClarifyCard from './ui/ClarifyCard.jsx'
import Toast from './ui/Toast.jsx'
import StartPicker from './ui/StartPicker.jsx'
import { EventMiniCard } from './ui/EventMiniCard.jsx'
import { canSpeak, speak } from './device/speech.js'
import { talkReducer, talkLabel, TALK_IDLE } from './state/talkState.js'
import { canListen, listenOnce, stopListening, sendListening } from './device/speechInput.js'
import { transcribe } from './api/asrClient.js'
import { failureMessage } from './state/failure.js'
import { useTrip, traceChips } from './state/useTrip.js'
import { buildUpcoming, ahead } from './state/upcoming.js'
import { radarVisible } from './state/radarVisible.js'
import { nearestPlace, LIBRARY_L3 } from './data/places.js'
import { snapStart } from './state/snapStart.js'
import { itemToPlace } from './search/itemToPlace.js'
import { metresFromCampus, ON_CAMPUS_M } from './data/campusView.js'
import { locate } from './device/position.js'
import { APP_NAME } from './config.js'
import ModePill from './ui/ModePill.jsx'
import NextUpCard from './ui/NextUpCard.jsx'
import { useOverlayInsets } from './ui/useOverlayInsets.js'
import { nextUpLines } from './state/nextUp.js'
import { sampleWalkMinutes } from './state/sampleMoment.js'
import { tourInsets, DEMO_TOUR, USER_TOUR } from './state/tour.js'
import WeatherAtmosphere from './ui/WeatherAtmosphere.jsx'
import TourCard from './ui/TourCard.jsx'
import TipsCard from './ui/TipsCard.jsx'
import { useTips } from './state/useTips.js'
import { useTour } from './state/useTour.js'
import { useGuide } from './state/useGuide.js'
import GuideCard from './ui/GuideCard.jsx'
import HelpHint from './ui/HelpHint.jsx'
import HelpedPrompt from './ui/HelpedPrompt.jsx'
import { isUserMode } from './state/mode.js'
import { DEMO_PLACES } from './data/places.js'
import { answerLine } from './state/answerLine.js'
import { useModeSetup } from './state/useModeSetup.js'
import { useModeWeather } from './state/modeLiveWeather.js'
import { useUsageLog } from './state/useUsageLog.js'
import { useLeaveBy } from './state/useLeaveBy.js'
import { SNAP_SAMPLES } from './data/snapSamples.js'
import { ASK_PROMPTS } from './data/askPrompts.js'
import { loadSampleFile } from './api/sampleFile.js'
import { onScreenWalkMinutes, originId } from './state/tripWalk.js'
import { nextClassDestination } from './state/actions/leaveByActions.js'

// Stable empty list: a fresh [] each render would re-run the map's camera effect.
const NO_EVENTS = []

// One panel at a time (the reducer owns the rule via state.panel): Upcoming
// list, Snap, Ask, Route compare, Steps, Start picker, Place search, Locate.
// Route compare shows Covered + Fastest; steps start only after a card tap.
// mode: MODES entry (Demo or User); the layout is the same in both, only
// the badge, the line under the top bar and live data differ.
export default function App({ mode, onSwitchMode }) {
  const live = isUserMode(mode.id)
  const trip = useTrip({ live })
  const panel = trip.panel
  // Demo mode's pickers offer only the seven offline places.
  const pickerPlaces = live ? trip.places : DEMO_PLACES
  const [askPhase, setAskPhase] = useState(null) // null | 'listening' | 'thinking' | 'answer'
  const [heard, setHeard] = useState('') // live transcript while listening
  const [talk, talkTo] = useReducer(talkReducer, TALK_IDLE)
  const [clarify, setClarify] = useState(null) // {question, draft, known}
  const [focusPin, setFocusPin] = useState(null)
  // Steps show only after a route card is picked for the current options.
  const [walkingFor, setWalkingFor] = useState(null)
  const [askFill, setAskFill] = useState(null) // { from, to, answer } read from a question
  const [pendingDest, setPendingDest] = useState(null) // destination place while resolving the start
  const [locateBusy, setLocateBusy] = useState(false)
  const walking = walkingFor !== null && walkingFor === trip.options

  // page title follows APP_NAME
  useEffect(() => {
    document.title = APP_NAME
  }, [])

  const arrived = trip.steps?.length > 0 && trip.stepIndex >= trip.steps.length - 1

  useModeSetup(mode.id, trip)
  const { liveData, onWeatherTap, goLive, canGoLive } = useModeWeather({ live, setWeatherMode: trip.setWeatherMode, cycleWeather: trip.cycleWeather, notify: trip.setNotice })
  const { logHelped, logTourStep, logTourSkip } = useUsageLog({
    enabled: live,
    timetable: trip.timetable,
    options: trip.options,
    panel,
    chosen: trip.chosen,
    arrived: walking && arrived,
  })
  const [doneFor, setDoneFor] = useState(null) // options whose arrived card was closed
  const tour = useTour(live ? USER_TOUR : DEMO_TOUR, {
    panel: walking && !panel && doneFor !== trip.options ? 'steps' : panel,
    onShow: logTourStep,
    onSkip: logTourSkip,
  })
  const signalTour = tour.signal
  // Only a newly added timetable counts, so a replay stays on the first hint.
  const seenTimetable = useRef(trip.timetable)
  useEffect(() => {
    if (trip.timetable === seenTimetable.current) return
    seenTimetable.current = trip.timetable
    if (trip.timetable?.length) signalTour('timetableAdded')
  }, [trip.timetable, signalTour])
  const tips = useTips({ panel, hasRoute: !!trip.options, openPanel: trip.openPanel })
  // A guide replaces the tour for good: close it so it does not return after.
  const closeTour = tour.close
  const guideApi = useRef({})
  const guide = useGuide({
    screens: {
      closeAll: () => trip.openPanel(null),
      openSnap: tips.openSnap,
      openAsk: () => guideApi.current.startAsk?.(),
      openSearch: () => guideApi.current.tapSearch?.(),
      openClasses: () => guideApi.current.tapClasses?.(),
    },
    acts: { weather: () => guideApi.current.tapWeather?.(), pickClass: () => guideApi.current.pickClass?.() },
    onStart: closeTour,
  })
  // The tour card waits while the tips card or a guide is on screen.
  const tourStep = panel === 'tips' || guide.active ? null : tour.step
  const closeForTour = tour.step?.closePanels
  const { openPanel } = trip
  useEffect(() => {
    if (closeForTour) openPanel(null)
  }, [closeForTour, tour.index, openPanel])
  // Hints 3 and 4 also hide the step sheet so the card has room.
  const showSteps = walking && !closeForTour && doneFor !== trip.options
  const [helpedFor, setHelpedFor] = useState(null)
  const askHelped = live && walking && arrived && !panel && helpedFor !== trip.options
  const answerHelped = useCallback(
    (a) => {
      logHelped(a)
      setHelpedFor(trip.options)
      trip.setNotice('Thanks')
    },
    [logHelped, trip],
  )
  const answer = trip.options && (panel === 'route' || panel === null) ? answerLine(trip.weather, trip.options, trip.chosen) : null

  const upcoming = buildUpcoming(trip.classes, trip.events)
  // Past rows (the user's own old posters) are listed, never counted or next.
  const upcomingAhead = ahead(upcoming)
  // Class being edited: { cls, isNew, unreadIndex }; shown in the 'editClass' panel.
  const [editing, setEditing] = useState(null)
  const editClass = (target) => { setEditing(target); trip.openPanel('editClass') }
  const closeEdit = () => { setEditing(null); trip.openPanel('upcoming') }
  // Covered walk minutes for the next class (live mode, one route call).
  const walkFrom = originId(trip)
  const leaveWalkMinutes = useLeaveBy({ enabled: live, upcoming: upcomingAhead, fromId: walkFrom })
  const setPanel = useCallback((next) => trip.openPanel(next), [trip])
  // Next-up card: Demo mode times the walk from the bundled routes.
  // Judge mode opens on a clean map: no next-up card until a timetable is in.
  const nextItem = live || trip.timetable?.length ? upcomingAhead[0] ?? null : null
  // The trip on screen wins, so the card and Route compare show one number.
  const walkMinutes =
    onScreenWalkMinutes(nextClassDestination(nextItem), trip) ??
    (live ? leaveWalkMinutes : sampleWalkMinutes(nextItem, walkFrom))
  const nextLines = nextUpLines(nextItem, walkMinutes, live ? liveData : null)

  // Overlay heights pad the map camera so the route stays in the open area.
  const hudRef = useRef(null)
  const bottomRef = useRef(null)
  const insets = useOverlayInsets([hudRef], [bottomRef])
  const [tourBox, setTourBox] = useState(null)
  const mapInsets = tourStep && tourStep.dock !== 'bottom' ? tourInsets(tourBox, insets) : insets

  // ----- timetable flow -----
  const runTimetable = useCallback(
    async (payload, draft) => {
      const res = await trip.sendTimetable(payload, draft)
      if (!res) return // unreadable: the Snap sheet stays open to try again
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
      // Close Snap, flash the Upcoming list open for 2 s so the new classes
      // are seen, then collapse it.
      trip.openPanel('upcoming')
      // Unread rows keep it open so the "couldn't be read" notice is seen.
      if (!res.unread?.length) setTimeout(() => {
        trip.closePanel('upcoming')
      }, 2000)
    },
    [trip, setClarify],
  )

  const answerClarify = useCallback(
    async (answer) => {
      if (!clarify) return
      await runTimetable({ draft: clarify.draft, followUp: answer }, true)
    },
    [clarify, runTimetable],
  )

  // ----- ask flow -----
  // Voice first: ILMU transcribes the recorded question, with the browser's
  // live words as the fallback. Words already heard when the
  // mic cuts out are kept and asked, not dropped to the text box. Anything
  // that closes the panel or taps Ask again stops the mic first — Ask while
  // listening sends what was heard, closing cancels it.
  const askTextRef = useRef(null)
  // Bumped whenever the spoken question is abandoned, so a late transcript
  // is dropped.
  const askRunRef = useRef(0)
  useEffect(() => {
    if (panel !== 'ask') askRunRef.current += 1
  }, [panel])
  // One-line honest ask status: mic blocked, voice unsupported, nothing
  // heard. Shown in the sheet next to the mic state; no silent fallback.
  const [askNoticeText, setAskNoticeText] = useState('')
  const askNotice = useCallback((text) => setAskNoticeText(text ?? ''), [setAskNoticeText])
  // Tapping Ask opens the sheet; the mic starts only from its talk button.
  const startAsk = useCallback(() => {
    if (askPhase === 'listening') {
      // Second tap on Ask: stop the mic and ask with what was heard.
      sendListening()
      return
    }
    trip.openPanel('ask')
    setHeard('')
    setAskNoticeText('')
    talkTo('stop')
    if (!canListen()) askNotice('Voice not supported here - type instead')
    setAskPhase('type')
  }, [trip, askPhase, askNotice, setAskPhase, setHeard])
  const startTalk = useCallback(() => {
    if (!canListen()) return
    setHeard('')
    setAskNoticeText('')
    talkTo('tap')
    setAskPhase('listening')
    const run = ++askRunRef.current
    listenOnce(15000, setHeard).then(async ({ text: browserText, error, audio }) => {
      let text = browserText
      let asrFailure = ''
      if (audio) {
        if (run !== askRunRef.current) return
        askNotice('Getting your words...')
        const asr = await transcribe(audio)
        if (run !== askRunRef.current) return
        const ilmuText = asr.ok ? String(asr.text ?? '').trim() : ''
        if (!asr.ok) asrFailure = failureMessage(asr)
        askNotice('')
        if (ilmuText) {
          text = ilmuText
          setHeard(ilmuText)
          // Long enough to read before the sheet moves on.
          await new Promise((done) => setTimeout(done, 700))
        }
        if (run !== askRunRef.current) return
      }
      if (error === 'denied') {
        askNotice('Mic blocked - allow it in browser settings')
        talkTo('stop')
        setAskPhase('type')
        return
      }
      if (error === 'stopped') {
        talkTo('stop')
        setAskPhase((p) => (p === 'listening' ? 'type' : p))
        return
      }
      if (!text) {
        askNotice(asrFailure || "Didn't catch that - try again")
        talkTo('nothing')
        setAskPhase('type')
        return
      }
      talkTo('heard')
      askTextRef.current?.(text)
    })
  }, [askNotice, setAskPhase, setHeard])

  // Ask never picks a route for the user: it ends in RouteCompare, the
  // "where are you" picker, or place search prefilled with their words.
  // status 'route' already opened the compare panel via the reducer.
  const afterAsk = useCallback((r) => {
    if (r.status === 'failed') {
      setAskNoticeText(r.message)
      setAskPhase('type')
      return
    }
    setAskPhase(null)
    if (r.status === 'confirm') {
      setAskFill({ from: r.from, to: r.to, answer: r.answer })
      trip.openPanel('search')
    } else if (r.status !== 'route') {
      trip.openPanel(null)
    }
  }, [trip, setAskPhase, setAskFill, setAskNoticeText])

  const askText = useCallback(
    async (text) => {
      if (!text?.trim()) return
      trip.openPanel('ask')
      setHeard('')
      setAskPhase('thinking')
      afterAsk(await trip.runAsk({ text }))
      talkTo('stop')
    },
    [trip, afterAsk, setAskPhase, setHeard],
  )
  useEffect(() => {
    askTextRef.current = askText
  }, [askText])

  // Everything that leaves the ask sheet while the mic is open stops it
  // first: X cancels the question, Send asks with what was heard, a chip or
  // suggestion tap replaces the speech with its own text.
  const cancelAsk = useCallback(() => {
    stopListening()
    talkTo('stop')
    setPanel(null)
    setAskPhase(null)
    setHeard('')
    setAskNoticeText('')
  }, [setPanel, setAskPhase, setHeard, setAskNoticeText])
  const sendAsk = useCallback(() => {
    if (askPhase !== 'listening') return
    setAskNoticeText('')
    sendListening()
  }, [askPhase, setAskNoticeText])
  const askFromSheet = useCallback(
    (text) => {
      askRunRef.current += 1
      stopListening() // a chip tap while listening replaces the spoken question
      setAskNoticeText('')
      askText(text)
    },
    [askText, setAskNoticeText],
  )

  // ----- tips card -----
  const toggleTips = () => {
    if (panel === 'tips') return tips.close()
    if (panel === 'ask') cancelAsk() // the mic stops before the card opens
    tips.open()
  }
  const tapWeather = () => {
    onWeatherTap()
    tour.signal('weatherChanged')
  }
  useEffect(() => {
    guideApi.current = { startAsk, tapWeather, tapSearch, tapClasses, pickClass }
  })
  const tapClasses = () => (upcoming.length ? trip.openPanel(panel === 'upcoming' ? null : 'upcoming') : trip.openPanel('snap'))
  const tapSearch = () => {
    setAskFill(null)
    setPanel('search')
  }
  const pickClass = () => {
    const first = upcoming.find((it) => it.kind === 'class' && !it.needsPlace) ?? upcoming.find((it) => !it.needsPlace)
    if (first) routeFromUpcoming(first)
  }
  const startGuide = (id) => {
    tips.close()
    guide.start(id)
  }
  const tapAsk = () => {
    tour.signal('askOpened')
    startAsk()
  }

  // ----- upcoming row flow: fly to the room, then route from the user's
  // start (snapped position -> GPS -> StartPicker), same order as Ask. -----
  const routeFromUpcoming = useCallback(
    async (item) => {
      trip.openPanel(null)
      setFocusPin(null)
      const dest = itemToPlace(item)
      if (!dest) return
      setFocusPin(dest) // CampusMap flies + drops the pin
      setPendingDest(dest)
      // Start resolution in Ask order: snapped position, then GPS, then ask.
      if (trip.snapPosition) {
        await trip.planFromTo(null, dest)
        setPendingDest(null)
        return
      }
      setLocateBusy(true)
      const fix = await locate()
      setLocateBusy(false)
      if (fix && metresFromCampus(fix) <= ON_CAMPUS_M) {
        const near = { ...nearestPlace(fix.lat, fix.lng), lat: fix.lat, lng: fix.lng }
        await trip.planFromTo(near, dest)
        setPendingDest(null)
        return
      }
      trip.openPanel('start')
    },
    [trip, setFocusPin, setLocateBusy, setPendingDest],
  )

  // Event poster: placed on the map, then routed like any Upcoming row.
  const addEventPoster = useCallback(
    async (photo) => {
      trip.openPanel(null)
      const ev = await trip.addEventPoster(photo, trip.snapPosition)
      if (ev) await routeFromUpcoming({ kind: 'event', title: ev.eventName, roomLabel: ev.venue, raw: ev })
    },
    [trip, routeFromUpcoming],
  )

  const pickStartForDest = useCallback(
    async (start) => {
      if (!pendingDest) return
      await trip.planFromTo(start, pendingDest)
      setPendingDest(null)
    },
    [trip, pendingDest, setPendingDest],
  )

  // ----- routing helpers -----
  const routeTo = useCallback(async (fromPlace, toPlace) => {
    if (!askFill) return trip.planFromTo(fromPlace, toPlace)
    const r = await trip.routeAsk(fromPlace, toPlace, askFill.answer)
    if (r.status === 'route') setAskFill(null)
  }, [trip, askFill, setAskFill])

  // ----- where am I -----
  const locateMe = useCallback(async () => {
    setLocateBusy(true)
    const r = await trip.locateMe()
    setLocateBusy(false)
    return r
  }, [trip, setLocateBusy])

  // A placed photo says where the user stands and re-routes the open trip
  // (Judge mode: to the Library) from there.
  const locatePhoto = useCallback(
    async (photo) => {
      const dest = trip.to ?? (live ? null : LIBRARY_L3)
      trip.openPanel(null)
      const pos = await trip.runSnap(photo)
      if (!pos) return
      const start = snapStart(pos)
      if (dest) await trip.planFromTo(start, dest)
      trip.setNotice(start.name)
    },
    [trip, live],
  )

  // Judge mode's Snap samples go through the same handlers as an upload.
  const sendSample = async (kind) => {
    const send = { timetable: (photo) => runTimetable({ photo }), event: addEventPoster, locate: locatePhoto }[kind]
    try {
      send(await loadSampleFile(SNAP_SAMPLES[kind]))
    } catch {
      trip.setNotice("Couldn't load the sample photo")
    }
  }

  const tickStep = trip.tickStep

  const weatherSweep = trip.weatherSweep
  const radarOn = radarVisible(trip.weather, walking)

  const startPickerDestination = pendingDest
  const onPickStart = pickStartForDest

  // Tapping the map closes whatever panel is open (the event pins stop
  // propagation so they still work). The ask mic stops first so the question
  // is cancelled, not sent.
  const onMapTap = useCallback(() => {
    if (panel) {
      stopListening()
      trip.openPanel(null)
      if (panel === 'ask') {
        setAskPhase(null)
        setHeard('')
      }
    }
  }, [trip, panel, setAskPhase, setHeard])

  return (
    <main className="relative h-full w-full max-w-[390px] mx-auto overflow-clip flex flex-col bg-canvas">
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
          // The pin follows the route's endpoint when the weather moves the
          // Library entrance.
          focusPin={focusPin ?? (panel === null ? trip.focusPin : null)}
          events={panel === null || panel === 'route' ? trip.events : NO_EVENTS}
          onEventTap={(ev) => trip.setEventMini(ev)}
          snapPosition={trip.snapPosition}
          radarOn={radarOn}
          weather={trip.weather}
          walking={walking}
          insets={mapInsets}
          onTap={onMapTap}
        />
        <div key={weatherSweep} className={`weather-tint pointer-events-none absolute inset-0 tint-${trip.weather.toLowerCase()}`} />
        {weatherSweep > 0 && <div key={`sweep-${weatherSweep}`} className="weather-sweep pointer-events-none absolute inset-0" />}
        {trip.weather === 'Rain' && <RainOverlay />}
        <WeatherAtmosphere weather={trip.weather} />
      </div>

      {/* top HUD: three-button bar, next-up card + mode pill, Upcoming list */}
      <div ref={hudRef} className="relative z-20 px-gutter-lg pt-gutter-md flex flex-col gap-gutter-sm">
        <TopBar
          weather={trip.weather}
          onWeather={tapWeather}
          onLive={canGoLive ? goLive : null}
          liveOn={live && !!liveData}
          count={upcomingAhead.length}
          onClasses={tapClasses}
          classesOpen={panel === 'upcoming'}
          onSearch={tapSearch}
        />
        {panel !== 'upcoming' && (
          <div data-hud-row className="flex items-start gap-gutter-sm">
            <NextUpCard
              lines={nextLines}
              answer={answer}
              weather={trip.weather}
              liveLine={live ? liveData?.line ?? null : null}
              onOpen={() => {
                if (!nextItem) return
                tour.signal('nextClassOpened')
                routeFromUpcoming(nextItem)
              }}
            />
            <span className="ml-auto" />
            <ModePill mode={mode} onSwitch={onSwitchMode} onTour={toggleTips} />
          </div>
        )}
        <AnimatePresence>
          {panel === 'upcoming' && (
            <UpcomingList key="upcoming" items={upcoming} unread={trip.unread}
              onEdit={(item) => editClass({ cls: item.raw })}
              onAddUnread={(i) => editClass({ cls: draftFromUnread(trip.unread[i]), isNew: true, unreadIndex: i })}
              onPick={async (item) => {
              await routeFromUpcoming(item)
              tour.signal('classOpened')
            }} onClose={() => trip.openPanel(null)} onAddTimetable={() => trip.openPanel('snap')} onAddEvent={addEventPoster} />
          )}
        </AnimatePresence>
        <AnimatePresence>
        {trip.eventMini && (
          <EventMiniCard
            event={trip.eventMini}
            onRoute={() => {
              const ev = trip.eventMini
              trip.setEventMini(null)
              routeFromUpcoming({ kind: 'event', title: ev.eventName, roomLabel: ev.venue, raw: ev })
            }}
            onClose={() => trip.setEventMini(null)}
          />
        )}
        </AnimatePresence>
      </div>

      {/* where am I: round button on the map's right edge */}
      {/* Kept mounted (hidden) so its label fades once, not on every reopen. */}
      <div hidden={!!panel || showSteps}>
        <LocateButton onClick={locateMe} busy={locateBusy || trip.busy === 'locate'} />
      </div>

      {/* toast */}
      <div className="relative z-20 mt-auto pb-gutter-sm">
        <AnimatePresence>
          {askHelped && <HelpedPrompt key="helped" onAnswer={answerHelped} />}
        </AnimatePresence>
        <AnimatePresence>
          {trip.notice && (
            <Toast key={trip.notice} onAutoDismiss={() => trip.setNotice(null)}>
              {trip.notice}
            </Toast>
          )}
        </AnimatePresence>
      </div>

      {/* bottom: active sheet + dock */}
      <div ref={bottomRef} className="relative z-20 flex flex-col gap-gutter-sm">
        {(panel || trip.options) && (
          <div className="px-gutter-sm">
            <AnimatePresence mode="wait">
              {panel === 'search' && (
                <PlacePicker key="search" searchAll={live} initialFrom={askFill?.from} initialTo={askFill?.to} places={pickerPlaces} snapPosition={trip.snapPosition} onGo={routeTo} onClose={() => { setPanel(null); setAskFill(null) }} />
              )}
              {panel === 'editClass' && editing && (
                <ClassEditFlow key="editClass" cls={editing.cls} isNew={editing.isNew} places={pickerPlaces}
                  onSave={(patch) => {
                    if (editing.isNew) trip.addClass(trip.classEdits, { ...editing.cls, ...patch, type: patch.type || 'Class' }, editing.unreadIndex)
                    else trip.editClass(editing.cls.key, patch)
                    closeEdit()
                  }}
                  onDelete={() => { trip.deleteClass(editing.cls.key); closeEdit() }}
                  onClose={closeEdit}
                />
              )}
              {panel === 'start' && (
                <StartPicker key="start" searchAll={live} places={pickerPlaces} destination={startPickerDestination} onPick={onPickStart} onClose={() => setPanel(null)} />
              )}
              {panel === 'snap' && (
                <div key="snap">
                  <SnapSheet
                    key={tips.snapStep}
                    initialStep={tips.snapStep}
                    busy={trip.busy}
                    onTimetablePhoto={(photo) => runTimetable({ photo })}
                    onTimetableText={(text) => runTimetable({ text })}
                    onEventPhoto={addEventPoster}
                    onLocatePhoto={locatePhoto}
                    samples={live ? null : SNAP_SAMPLES}
                    onSample={sendSample}
                    onClose={() => setPanel(null)}
                  />
                  {clarify && (
                    <div className="mt-gutter-sm">
                      <ClarifyCard question={clarify.question} known={clarify.known} onAnswer={answerClarify} />
                    </div>
                  )}
                </div>
              )}
              {panel === 'tips' && (
                <TipsCard
                  key="tips"
                  busy={trip.busy}
                  handlers={{ guide: startGuide }}
                  onClose={tips.close}
                />
              )}
              {panel === 'locate' && (
                <LocateSheet key="locate" searchAll={live} places={pickerPlaces} onPick={trip.choosePlace} onPhoto={locatePhoto} onClose={() => setPanel(null)} />
              )}
              {panel === 'ask' && (
                <AskSheet
                  key="ask"
                  phase={askPhase}
                  heard={heard}
                  notice={askNoticeText}
                  answer={trip.askAnswer}
                  weather={trip.weather}
                  chips={traceChips(trip.trace)}
                  suggestions={live ? ASK_PROMPTS.user : ASK_PROMPTS.judge}
                  suggestionsFirst={!live}
                  onAskText={askFromSheet}
                  onSendListening={sendAsk}
                  talkLabel={canListen() ? talkLabel(talk) : null}
                  onTalk={startTalk}
                  onClose={cancelAsk}
                />
              )}
              {!panel && showSteps && trip.steps?.length > 0 ? (
                <StepSheet
                  key="steps"
                  steps={trip.steps}
                  option={trip.chosen === 'covered' && trip.options?.covered ? trip.options.covered : trip.options?.fastest}
                  stepIndex={trip.stepIndex}
                  onTick={tickStep}
                  onRewind={trip.rewindStep}
                  destination={trip.to}
                  onDone={() => { setDoneFor(trip.options); trip.finishWalk() }}
                />
              ) : (
                panel === 'route' && trip.options && (
                  <RouteCompare
                    key="compare"
                    options={trip.options}
                    chosen={trip.chosen}
                    weather={trip.weather}
                    destination={trip.ends?.covered?.to ?? trip.to}
                    onChoose={(kind) => {
                      tour.signal('routeChosen')
                      trip.chooseRoute(kind)
                      setWalkingFor(trip.options)
                      setDoneFor(null)
                    }}
                    onClose={() => trip.openPanel(null)}
                    fromAsk={!!trip.askAnswer && trip.askAnswer.options === trip.options}
                    onSpeak={canSpeak(trip.askAnswer?.audioUrl) ? (text) => speak(text, trip.askAnswer?.audioUrl) : null}
                  />
                )
              )}
            </AnimatePresence>
          </div>
        )}

        {tips.hint && panel !== 'tips' && <HelpHint onOpen={toggleTips} onDismiss={tips.dismissHint} />}
        <GuideCard step={guide.step} index={guide.index} total={guide.total} weather={trip.weather} onNext={guide.next} onSkip={guide.skip} />
        <TourCard step={tourStep} index={tour.index} total={tour.total} done={tour.done} onNext={tour.next} onSkip={tour.skip} bottomInset={insets.bottom} onHeight={setTourBox} />

        <ActionPill onSnap={() => setPanel('snap')} onAsk={tapAsk} busy={trip.busy} listening={askPhase === 'listening'} />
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
