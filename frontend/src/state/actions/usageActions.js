import { sendUsage } from '../../api/usageClient.js'
import { getSessionId } from '../../device/sessionId.js'
import { makeEvent } from '../usageEvents.js'

// Usage logger: User mode only. In Demo mode it is a no-op, so nothing is
// sent and no session id is created.
export function makeUsageLogger(enabled) {
  if (!enabled) return () => {}
  const sessionId = getSessionId()
  return (event, props) => {
    sendUsage(makeEvent(sessionId, event, props))
  }
}
