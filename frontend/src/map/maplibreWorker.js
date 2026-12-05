import { setWorkerUrl } from 'maplibre-gl'
// maplibre-gl 6 builds its worker URL from a runtime string, so Vite never
// emits the worker file in production; bundle it explicitly and point at it.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

setWorkerUrl(workerUrl)
