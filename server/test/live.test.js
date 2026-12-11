import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

const TOMORROW = '2026-12-11'
const LATER = '2026-12-12'

let db
let app
let server
let baseUrl

beforeAll(async () => {
  db = await startDatabase()
  app = buildApp(db.connection)
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  await db.stop()
})

beforeEach(async () => {
  await db.reset()
  await seedTurfs(db.connection)
})

// Opens the availability stream and collects the events it sends
async function openStream(turfId, date) {
  const controller = new AbortController()
  const response = await fetch(`${baseUrl}/api/turfs/${turfId}/availability/stream?date=${date}`, {
    signal: controller.signal,
  })
  const events = []
  const decoder = new TextDecoder()
  let buffer = ''
  const reading = (async () => {
    try {
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true })
        const blocks = buffer.split('\n\n')
        buffer = blocks.pop()
        for (const block of blocks) {
          const event = block.match(/^event: (.+)$/m)?.[1]
          const data = block.match(/^data: (.+)$/m)?.[1]
          if (event) events.push({ event, data: JSON.parse(data) })
        }
      }
    } catch (error) {
      if (error.name !== 'AbortError') throw error
    }
  })()
  return {
    response,
    events,
    async close() {
      controller.abort()
      await reading
    },
  }
}

function waitFor(check, timeout = 2000) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const timer = setInterval(() => {
      if (check()) {
        clearInterval(timer)
        resolve()
      } else if (Date.now() - started > timeout) {
        clearInterval(timer)
        reject(new Error('Timed out waiting for the stream'))
      }
    }, 20)
  })
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function book(overrides) {
  return request(app)
    .post('/api/bookings')
    .set(authHeader(players.rahim))
    .send({
      turfId: 'agrabad-arena',
      sport: 'Football',
      date: TOMORROW,
      startHour: 17,
      hours: 2,
      name: 'Rahim Uddin',
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
      ...overrides,
    })
}

describe('GET /api/turfs/:turfId/availability/stream', () => {
  it('sends an event when a Booking takes Slots on that Turf and date', async () => {
    const stream = await openStream('agrabad-arena', TOMORROW)
    expect(stream.response.status).toBe(200)
    expect(stream.response.headers.get('content-type')).toMatch(/^text\/event-stream/)

    await book()

    await waitFor(() => stream.events.length > 0)
    expect(stream.events).toEqual([
      { event: 'availability', data: { turfId: 'agrabad-arena', date: TOMORROW } },
    ])
    await stream.close()
  })

  it('sends nothing for a Booking on another date', async () => {
    const stream = await openStream('agrabad-arena', TOMORROW)

    await book({ date: LATER })
    await pause(200)

    expect(stream.events).toEqual([])
    await stream.close()
  })

  it('sends nothing when a Booking is refused', async () => {
    await book()
    const stream = await openStream('agrabad-arena', TOMORROW)

    expect((await book()).status).toBe(409)
    await pause(200)

    expect(stream.events).toEqual([])
    await stream.close()
  })

  it('sends an event when a Cancellation frees Slots on that Turf and date', async () => {
    const booking = (await book()).body.booking
    const stream = await openStream('agrabad-arena', TOMORROW)

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set(authHeader(players.rahim))
    expect(response.status).toBe(200)

    await waitFor(() => stream.events.length > 0)
    expect(stream.events).toEqual([
      { event: 'availability', data: { turfId: 'agrabad-arena', date: TOMORROW } },
    ])
    await stream.close()
  })

  it('sends an event when an Admin Cancellation frees Slots on that Turf and date', async () => {
    const booking = (await book()).body.booking
    await request(app).get('/api/me').set(authHeader(players.karim)) // signs in once
    await makeAdmin(db.connection, players.karim.email)
    const stream = await openStream('agrabad-arena', TOMORROW)

    const response = await request(app)
      .post(`/api/admin/bookings/${booking.id}/cancel`)
      .set(authHeader(players.karim))
      .send({ reason: 'Pitch maintenance.' })
    expect(response.status).toBe(200)

    await waitFor(() => stream.events.length > 0)
    expect(stream.events).toEqual([
      { event: 'availability', data: { turfId: 'agrabad-arena', date: TOMORROW } },
    ])
    await stream.close()
  })

  it('sends an event when an Admin adds a Block, and again when they remove it', async () => {
    await request(app).get('/api/me').set(authHeader(players.karim)) // signs in once
    await makeAdmin(db.connection, players.karim.email)
    const stream = await openStream('agrabad-arena', TOMORROW)
    const expected = { event: 'availability', data: { turfId: 'agrabad-arena', date: TOMORROW } }

    const added = await request(app)
      .post('/api/admin/blocks')
      .set(authHeader(players.karim))
      .send({ turfId: 'agrabad-arena', date: TOMORROW, startHour: 9, hours: 2, reason: 'Resurfacing' })
    expect(added.status).toBe(201)
    await waitFor(() => stream.events.length > 0)
    expect(stream.events).toEqual([expected])

    const removed = await request(app)
      .delete(`/api/admin/blocks/${added.body.block.id}`)
      .set(authHeader(players.karim))
    expect(removed.status).toBe(204)
    await waitFor(() => stream.events.length > 1)
    expect(stream.events).toEqual([expected, expected])
    await stream.close()
  })

  it('returns 400 for a date outside the 7-day window', async () => {
    const response = await request(app).get('/api/turfs/agrabad-arena/availability/stream?date=2026-12-30')
    expect(response.status).toBe(400)
  })
})
