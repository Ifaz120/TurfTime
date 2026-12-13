import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// Rahim's Booking: 11 Dec, 5 PM to 7 PM Chattogram (11:00 to 13:00 UTC).
// His Cancellation cutoff is 05:00 UTC; an Admin can cancel until Start.
const TOMORROW = '2026-12-11'
const BOOKED_AT = new Date('2026-12-10T08:20:00Z')
const PAST_THE_CUTOFF = new Date('2026-12-11T09:00:00Z')
const START = new Date('2026-12-11T11:00:00Z')
const REASON = 'Floodlights are being repaired.'
const admin = players.karim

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
  await request(app).get('/api/me').set(authHeader(admin)) // signs in once
  await makeAdmin(db.connection, admin.email)
})

function book(player = players.rahim) {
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
    })
}

async function bookAsRahim() {
  const response = await book()
  expect(response.status).toBe(201)
  return response.body.booking
}

function adminCancel(bookingId, body = { reason: REASON }, as = admin) {
  return request(app).post(`/api/admin/bookings/${bookingId}/cancel`).set(authHeader(as)).send(body)
}

async function rahimsBookings() {
  const response = await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))
  return response.body.bookings
}

describe('POST /api/admin/bookings/:id/cancel', () => {
  it('cancels past the Player cutoff, with the reason the Player sees, and frees the Slots', async () => {
    const booking = await bookAsRahim()
    clock = PAST_THE_CUTOFF

    const response = await adminCancel(booking.id, { reason: `  ${REASON}  ` })

    expect(response.status).toBe(200)
    expect(response.body.booking).toMatchObject({
      status: 'cancelled',
      cancelledBy: 'admin',
      cancellationReason: REASON,
      cancelledAt: PAST_THE_CUTOFF.toISOString(),
    })
    const [seen] = await rahimsBookings()
    expect(seen).toMatchObject({ status: 'cancelled', cancelledBy: 'admin', cancellationReason: REASON })
    expect((await book(players.karim)).status).toBe(201)
  })

  it('can cancel one second before Start', async () => {
    const booking = await bookAsRahim()
    clock = new Date(START.getTime() - 1000)
    expect((await adminCancel(booking.id)).status).toBe(200)
  })

  it('returns 403 BOOKING_STARTED from Start on, and changes nothing', async () => {
    const booking = await bookAsRahim()
    clock = START

    const response = await adminCancel(booking.id)

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('BOOKING_STARTED')
    const [seen] = await rahimsBookings()
    expect(seen.status).toBe('confirmed')
  })

  it('returns 409 ALREADY_CANCELLED the second time', async () => {
    const booking = await bookAsRahim()
    await adminCancel(booking.id)

    const response = await adminCancel(booking.id)

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('ALREADY_CANCELLED')
  })

  it('returns 409 ALREADY_CANCELLED for a Booking the Player cancelled, keeping it theirs', async () => {
    const booking = await bookAsRahim()
    await request(app).post(`/api/bookings/${booking.id}/cancel`).set(authHeader(players.rahim))

    const response = await adminCancel(booking.id)

    expect(response.status).toBe(409)
    const [seen] = await rahimsBookings()
    expect(seen.cancelledBy).toBe('player')
    expect(seen.cancellationReason).toBeUndefined()
  })

  it.each([
    ['missing', {}],
    ['blank', { reason: '   ' }],
    ['not text', { reason: 42 }],
    ['over 200 characters', { reason: 'x'.repeat(201) }],
  ])('returns 400 INVALID_REASON when the reason is %s', async (_case, body) => {
    const booking = await bookAsRahim()

    const response = await adminCancel(booking.id, body)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_REASON')
    expect(response.body.error.fields).toHaveProperty('reason')
  })

  it('accepts a reason of exactly 200 characters', async () => {
    const booking = await bookAsRahim()
    expect((await adminCancel(booking.id, { reason: 'x'.repeat(200) })).status).toBe(200)
  })

  it.each(['6756e5f0a1b2c3d4e5f60718', 'not-an-id'])('returns 404 for the unknown Booking %s', async (id) => {
    const response = await adminCancel(id)
    expect(response.status).toBe(404)
  })

  it('returns 403 NOT_ADMIN for a Player, even on their own Booking', async () => {
    const booking = await bookAsRahim()

    const response = await adminCancel(booking.id, { reason: REASON }, players.rahim)

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('NOT_ADMIN_OR_OWNER')
  })

  it('shows up in the Admin list with its reason', async () => {
    const booking = await bookAsRahim()
    await adminCancel(booking.id)

    const response = await request(app).get('/api/admin/bookings').query({ date: TOMORROW }).set(authHeader(admin))

    expect(response.body.bookings[0]).toMatchObject({ cancelledBy: 'admin', cancellationReason: REASON })
  })
})

