// Opens the microphone before speech recognition starts. On phones the
// permission prompt is still open when recognition starts, and recognition
// reports "not-allowed" before the user taps Allow.
//   { stream }        mic open
//   { denied: true }  user or browser blocked the mic
//   { stream: null }  no getUserMedia here; recognition asks on its own
export async function openMic() {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return { stream: null }
  try {
    return { stream: await navigator.mediaDevices.getUserMedia({ audio: true }) }
  } catch (err) {
    const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError'
    return denied ? { denied: true } : { stream: null }
  }
}
