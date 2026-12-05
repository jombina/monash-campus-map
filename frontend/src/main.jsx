import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import { MotionConfig } from 'motion/react'
import ModeGate from './entry/ModeGate.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ModeGate />
    </MotionConfig>
  </StrictMode>,
)
