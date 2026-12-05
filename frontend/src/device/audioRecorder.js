// Records the spoken question from the mic, alongside the browser's live text.
const TYPES = ['audio/webm', 'audio/mp4']
const STOP_WAIT_MS = 1000

const supportedType = () => {
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null
  return TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null
}

// Returns null where recording is unsupported. stop() resolves a Blob, or null
// when nothing was captured; cancel() throws the audio away. Both free the mic.
export function startRecording() {
  const type = supportedType()
  if (!type) return null
  const chunks = []
  let stream = null
  let recorder = null
  let closed = false

  const release = () => stream?.getTracks().forEach((track) => track.stop())

  // The mic opens asynchronously, so it can arrive after stop() or cancel().
  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((opened) => {
      stream = opened
      if (closed) return release()
      recorder = new MediaRecorder(stream, { mimeType: type })
      recorder.ondataavailable = (e) => e.data?.size && chunks.push(e.data)
      recorder.start()
    })
    .catch(release)

  const stop = () =>
    new Promise((resolve) => {
      closed = true
      let timer = null
      const done = () => {
        clearTimeout(timer)
        release()
        resolve(chunks.length ? new Blob(chunks, { type }) : null)
      }
      if (!recorder || recorder.state === 'inactive') return done()
      recorder.onstop = done
      timer = setTimeout(done, STOP_WAIT_MS)
      try {
        recorder.stop()
      } catch {
        done()
      }
    })

  return { stop, cancel: () => void stop() }
}
