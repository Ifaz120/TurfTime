import { EventEmitter } from 'node:events'

// Tells open slot grids when a Turf's taken hours change on a date.
// In-process only: fine while the API runs as a single instance (Render's free tier).
export function createAvailabilityHub() {
  const emitter = new EventEmitter()
  emitter.setMaxListeners(0) // one listener per open grid

  const key = (turfId, date) => `${turfId}|${date}`

  return {
    publish(turfId, date) {
      emitter.emit(key(turfId, date), { turfId, date })
    },
    subscribe(turfId, date, listener) {
      emitter.on(key(turfId, date), listener)
      return () => emitter.off(key(turfId, date), listener)
    },
  }
}

// Keeps proxies from closing a quiet stream
const HEARTBEAT_MS = 25_000

// Streams Server-Sent Events to one client until it disconnects
export function streamAvailability(req, res, hub, { turfId, date }) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  })
  // Tell the browser to retry after 3 seconds if the connection drops
  res.write('retry: 3000\n\n')

  const unsubscribe = hub.subscribe(turfId, date, (data) => {
    res.write(`event: availability\ndata: ${JSON.stringify(data)}\n\n`)
  })
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), HEARTBEAT_MS)

  req.on('close', () => {
    clearInterval(heartbeat)
    unsubscribe()
  })
}
