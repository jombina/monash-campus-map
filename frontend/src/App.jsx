import { useState } from 'react'
import CampusMap from './map/CampusMap.jsx'
import TopBar from './ui/TopBar.jsx'
import NextClassCard from './ui/NextClassCard.jsx'
import AgentSteps from './ui/AgentSteps.jsx'
import ActionButton from './ui/ActionButton.jsx'
import PlanSheet from './ui/PlanSheet.jsx'
import RoomSearch from './ui/RoomSearch.jsx'
import { useTrip } from './state/useTrip.js'

export default function App() {
  const trip = useTrip()
  const [stepsOpen, setStepsOpen] = useState(false)

  return (
    <main className="relative h-full w-full max-w-[390px] mx-auto overflow-hidden flex flex-col bg-canvas">
      <div className="absolute inset-0 z-0">
        <CampusMap stops={trip.stops} routes={trip.routes} focusStop={trip.focusStop} runId={trip.runId} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-lavender/60 via-transparent to-mint/60" />
      </div>

      <div className="relative z-10 px-4 pt-4 flex flex-col gap-3">
        <TopBar />
        <NextClassCard nextClass={trip.nextClass} onTap={trip.runSnap} />
        <RoomSearch onSearch={trip.runRoom} />
      </div>

      <div className="relative z-20 mt-auto px-4 mb-2 flex justify-end">
        <AgentSteps trace={trip.trace} open={stepsOpen} onToggle={() => setStepsOpen((v) => !v)} />
      </div>

      <div className="relative z-20 flex flex-col gap-3">
        <div className={`px-4 flex items-center justify-center gap-6 ${trip.plan.length ? '' : 'pb-8'}`}>
          <ActionButton icon="photo_camera" label="Snap" busy={trip.busy === 'snap'} disabled={!!trip.busy} onPress={trip.runSnap} />
          <ActionButton icon="mic" label="Ask" busy={trip.busy === 'ask'} disabled={!!trip.busy} onPress={trip.runAsk} />
        </div>
        <PlanSheet plan={trip.plan} bufferMinutes={trip.bufferMinutes} runId={trip.runId} />
      </div>
    </main>
  )
}
