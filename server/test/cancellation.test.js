import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// Rahim's Booking: 11 Dec, 5 PM to 7 PM Chattogram (11:00 to 13:00 UTC).
// Its Cancellation cutoff is 6 hours before Start: 05:00 UTC.
const TOMORROW = '2026-12-11'
const BOOKED_AT = new Date('2026-12-10T08:20:00Z')
const CUTOFF = new Date('2026-12-11T05:00:00Z')

let db
let app
let clock

beforeAll(async () => {
  db = await startDatabase()
  app = buildApp(db.connection, { now: () => clock })
})

afterAll(() => db.stop())

beforeEach(async () => {
  await db.reset()
  await seedTurfs(db.connection)
  clock = BOOKED_AT
})

function book(player, overrides) {
  return request(app)
    .post('/api/bookings')
    .set(authHeader(player))
    .send({
      turfId: 'agrabad-arena',
      sport: 'Football',
      date: TOMORROW,
      startHour: 17,
      hours: 2,
      name: player.name,
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
      ...overrides,
    })
}

async function bookAsRahim() {
  const response = await book(players.rahim)
  return response.body.booking
}

function cancel(player, bookingId) {
  return request(app).post(`/api/bookings/${bookingId}/cancel`).set(authHeader(player))
}

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels one second before the cutoff and frees the Slots straight away', async () => {
    const booking = await bookAsRahim()
    clock = new Date(CUTOFF.getTime() - 1000)

    const response = await cancel(players.rahim, booking.id)

    expect(response.status).toBe(200)
    expect(response.body.booking).toMatchObject({
      id: booking.id,
      status: 'cancelled',
      cancelledBy: 'player',
      cancelledAt: '2026-12-11T04:59:59.000Z',
    })

    const mine = await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))
    expect(mine.body.bookings.map((b) => b.status)).toEqual(['cancelled'])

    const availability = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(availability.body.bookedHours).toEqual([])

    expect((await book(players.karim)).status).toBe(201)
  })
})

describe('after the Cancellation cutoff', () => {
  it.each([
    ['exactly at the cutoff', '2026-12-11T05:00:00Z'],
    ['inside the cutoff', '2026-12-11T09:30:00Z'],
    ['after Start', '2026-12-11T11:30:00Z'],
    ['after the end', '2026-12-11T14:00:00Z'],
  ])('refuses with 403 CANCELLATION_CLOSED %s, and keeps the Booking', async (_label, time) => {
    const booking = await bookAsRahim()
    clock = new Date(time)

    const response = await cancel(players.rahim, booking.id)

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('CANCELLATION_CLOSED')

    const mine = await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))
    expect(mine.body.bookings.map((b) => b.status)).toEqual(['confirmed'])
    // Checked on the booked date's grid; the clock may be past it, so look before moving it
    clock = BOOKED_AT
    const availability = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(availability.body.bookedHours).toEqual([17, 18])
  })
})

describe('refused Cancellations', () => {
  it("returns 404 for another Player's Booking, so it doesn't reveal that it exists", async () => {
    const booking = await bookAsRahim()

    const response = await cancel(players.karim, booking.id)

    expect(response.status).toBe(404)
    const mine = await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))
    expect(mine.body.bookings.map((b) => b.status)).toEqual(['confirmed'])
  })

  it.each([
    ['an unknown Booking id', '0123456789abcdef01234567'],
    ['a malformed Booking id', 'not-an-id'],
  ])('returns 404 for %s', async (_label, id) => {
    const response = await cancel(players.rahim, id)
    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })

  it('returns 409 ALREADY_CANCELLED the second time', async () => {
    const booking = await bookAsRahim()
    await cancel(players.rahim, booking.id)

    const response = await cancel(players.rahim, booking.id)

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('ALREADY_CANCELLED')
  })

  it("leaves alone the new Booking that took a cancelled Booking's hours", async () => {
    const first = await bookAsRahim()
    await cancel(players.rahim, first.id)
    await book(players.karim)

    expect((await cancel(players.rahim, first.id)).status).toBe(409)

    const availability = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(availability.body.bookedHours).toEqual([17, 18])
  })
})
