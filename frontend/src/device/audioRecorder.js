// Records the spoken question from the mic, alongside the browser's live text.
const TYPES = ['audio/webm', 'audio/mp4']
const STOP_WAIT_MS = 1000

const supportedType = () => {
  if (typeof MediaRecorder === 'undefined') return null
  return TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null
}

// Records from a mic stream already opened by openMic. Returns null where
// recording is unsupported. stop() resolves a Blob, or null when nothing was
// captured; cancel() throws the audio away. Both free the mic.
export function startRecording(stream) {
  const release = () => stream?.getTracks().forEach((track) => track.stop())
  const type = supportedType()
  if (!type || !stream) {
    release()
    return null
  }
  const chunks = []
  let recorder = null
  try {
    recorder = new MediaRecorder(stream, { mimeType: type })
    recorder.ondataavailable = (e) => e.data?.size && chunks.push(e.data)
    recorder.start()
  } catch {
    recorder = null
  }

  const stop = () =>
    new Promise((resolve) => {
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
