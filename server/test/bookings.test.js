import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
const TODAY = '2026-12-10'
const TOMORROW = '2026-12-11'

let db
let app

beforeAll(async () => {
  db = await startDatabase()
  app = buildApp(db.connection)
})

afterAll(() => db.stop())

beforeEach(async () => {
  await db.reset()
  await seedTurfs(db.connection)
})

function validBooking(overrides = {}) {
  return {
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
  }
}

describe('POST /api/bookings authentication', () => {
  it('returns 401 without a token', async () => {
    const response = await request(app).post('/api/bookings').send(validBooking())

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('returns 401 with an invalid token', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', 'Bearer not-a-real-token')
      .send(validBooking())

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  // No endpoint returns users yet, so this reads the collection; switch to the Profile API when it exists
  it('creates a player user document on the first signed-in request, once', async () => {
    await request(app).post('/api/bookings').set(authHeader(players.rahim)).send(validBooking())
    await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking({ startHour: 8 }))

    const users = await db.connection.collection('users').find({}, { projection: { _id: 0, __v: 0 } }).toArray()
    expect(users).toEqual([{ uid: 'uid-rahim', email: 'rahim@example.com', name: 'Rahim Uddin', phone: '', role: 'player' }])
  })
})

describe('POST /api/bookings', () => {
  it('saves a Booking priced by the server, ignoring any client price', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking({ totalPrice: 1 }))

    expect(response.status).toBe(201)
    expect(response.body.booking).toMatchObject({
      turfId: 'agrabad-arena',
      turfName: 'Agrabad Arena',
      sport: 'Football',
      date: TOMORROW,
      startHour: 17,
      hours: 2,
      totalPrice: 4000, // 5 PM at the day rate + 6 PM at the peak rate
      name: 'Rahim Uddin',
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
      status: 'confirmed',
      cancellationCutoff: '2026-12-11T05:00:00.000Z', // 6 hours before 5 PM Chattogram
    })
    expect(response.body.booking.id).toEqual(expect.any(String))
  })

  it('takes the booked hours out of availability, showing no Player or Booking data', async () => {
    await request(app).post('/api/bookings').set(authHeader(players.rahim)).send(validBooking())

    // Signed out, and the whole body, so any leaked id or name would fail this
    const response = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(response.body).toEqual({ turfId: 'agrabad-arena', date: TOMORROW, bookedHours: [17, 18], unavailableHours: [] })
  })
})

describe('overlapping Bookings', () => {
  it('refuses the second with 409 SLOT_TAKEN and saves none of it', async () => {
    await request(app).post('/api/bookings').set(authHeader(players.rahim)).send(validBooking())

    // 6 PM to 9 PM overlaps Rahim's 6 PM hour
    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.karim))
      .send(validBooking({ startHour: 18, hours: 3, name: 'Karim Ahmed' }))

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('SLOT_TAKEN')

    const availability = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(availability.body.bookedHours).toEqual([17, 18])
  })

  it('lets exactly one of several simultaneous requests win', async () => {
    const attempts = [
      validBooking({ startHour: 19, hours: 2 }),
      validBooking({ startHour: 20, hours: 1 }),
      validBooking({ startHour: 18, hours: 3 }),
      validBooking({ startHour: 20, hours: 3, name: 'Karim Ahmed' }),
      validBooking({ startHour: 19, hours: 2 }),
    ]

    const responses = await Promise.all(
      attempts.map((body, index) =>
        request(app)
          .post('/api/bookings')
          .set(authHeader(index % 2 ? players.karim : players.rahim))
          .send(body),
      ),
    )

    // Every attempt covers 8 PM, so only one can succeed
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409])
    const winner = responses.find((r) => r.status === 201).body.booking
    const availability = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(availability.body.bookedHours).toEqual(
      Array.from({ length: winner.hours }, (_, i) => winner.startHour + i),
    )
  })
})

describe('refused Bookings', () => {
  it('returns 400 with a message per invalid detail', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking({ name: 'Al', phone: '12345', teamName: ' ', players: 3 }))

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_BOOKING')
    expect(response.body.error.fields).toEqual({
      name: 'Name must be at least 3 characters.',
      phone: 'Enter an 11-digit Bangladeshi number, like 01712345678.',
      teamName: 'Enter your team name.',
      players: 'Football needs 5 to 22 players.',
    })
  })

  it.each([
    ['includes a Past Slot', { date: TODAY, startHour: 13 }, 'slot', '1:00 PM – 2:00 PM has already passed.'],
    ['runs past midnight', { startHour: 22, hours: 3 }, 'slot', 'A 3-hour booking from 10:00 PM would go past midnight.'],
    ['is longer than 3 hours', { hours: 4 }, 'slot', 'Book between 1 and 3 hours.'],
    ['is outside the 7-day window', { date: '2026-12-17' }, 'date', 'Pick a date from today to 6 days ahead.'],
    ['is for a sport the Turf does not offer', { sport: 'Cricket' }, 'sport', 'Agrabad Arena does not offer Cricket.'],
    ['has no sport', { sport: undefined }, 'sport', 'Pick Football or Cricket.'],
    ['is for an unknown sport', { sport: 'Tennis' }, 'sport', 'Pick Football or Cricket.'],
  ])('returns 400 when the Booking %s', async (_label, overrides, field, message) => {
    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking(overrides))

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_BOOKING')
    expect(response.body.error.fields).toEqual({ [field]: message })
  })

  it('returns 400 for an unknown Turf', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking({ turfId: 'no-such-turf' }))

    expect(response.status).toBe(400)
    expect(response.body.error.fields).toEqual({ turfId: 'This turf is not taking bookings.' })
  })

  it('returns 400 for a Deactivated Turf', async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { active: false } })

    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking())

    expect(response.status).toBe(400)
    expect(response.body.error.fields).toEqual({ turfId: 'This turf is not taking bookings.' })
  })

  it('saves nothing when it refuses a Booking', async () => {
    await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send(validBooking({ phone: 'nope' }))

    const availability = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
    expect(availability.body.bookedHours).toEqual([])
  })
})
