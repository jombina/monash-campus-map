import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import { MotionConfig } from 'motion/react'
import ModeGate from './entry/ModeGate.jsx'
import { pickInitialMode } from './state/mode.js'
import { wakeBackend } from './api/wake.js'

// Fire-and-forget backend wake ping, User mode only: Demo runs entirely on
// sample data and must never wait on a sleeping server.
if (pickInitialMode(
  new URLSearchParams(window.location.search).get('mode'),
  window.localStorage.getItem('naung.mode'),
)) wakeBackend()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ModeGate />
    </MotionConfig>
  </StrictMode>,
)
