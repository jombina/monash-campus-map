import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import { MotionConfig } from 'motion/react'
import ModeGate from './entry/ModeGate.jsx'
import './map/maplibreWorker.js'
import { wakeBackend } from './api/wake.js'

// Wake the backend on every first load (including the entry screen), so it is
// up by the time a judge or tester asks for a live route. Nothing waits on it.
wakeBackend()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ModeGate />
    </MotionConfig>
  </StrictMode>,
)
