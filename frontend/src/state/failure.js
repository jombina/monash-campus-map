// What to tell the user when a call gave no answer: the backend's own
// message, or this line when the server could not be reached.
export const UNREACHABLE = "Couldn't reach the server, try again"

export const failureMessage = (res) => res?.message || UNREACHABLE
