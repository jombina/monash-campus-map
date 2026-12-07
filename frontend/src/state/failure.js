// What to tell the user when a call gave no answer: the backend's own
// message, or this line when the server could not be reached.
export const UNREACHABLE = 'The server is waking up, this can take up to a minute. Try again shortly.'

export const failureMessage = (res) => res?.message || UNREACHABLE
export const TIMED_OUT = 'No answer after 50 seconds. Try again, or name a room and a building.'

export const thrownFailure = (err) => (err?.name === 'TimeoutError' ? { ok: false, message: TIMED_OUT } : { ok: false })
