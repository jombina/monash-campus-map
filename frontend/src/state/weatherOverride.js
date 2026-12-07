// User mode weather source (pure): live weather drives the mode until the
// student taps the chip; "Live" hands it back.
export const FOLLOW_LIVE = { manual: false }
export const MANUAL = { manual: true }

// Should a live reading set the weather right now?
export const followsLive = (source, mode) => !source.manual && !!mode

// Mode to apply the moment the student returns to live (none until fetched).
export const modeOnReturn = (data) => data?.mode ?? null

export const weatherChangedNotice = (mode) => `Weather changed to ${mode}`
