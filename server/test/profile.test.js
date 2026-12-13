import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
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

const me = (player = players.rahim) => request(app).get('/api/me').set(authHeader(player))
const patch = (body, player = players.rahim) => request(app).patch('/api/me').set(authHeader(player)).send(body)

describe('GET /api/me', () => {
  it('returns name, email, phone and role', async () => {
    const response = await me()

    expect(response.body.user).toEqual({
      uid: 'uid-rahim',
      email: 'rahim@example.com',
      name: 'Rahim Uddin',
      phone: '',
      role: 'player',
    })
  })
})

describe('PATCH /api/me', () => {
  it('changes the name and phone', async () => {
    const response = await patch({ name: '  Rahim Khan ', phone: '01812345678' })

    expect(response.status).toBe(200)
    expect(response.body.user).toMatchObject({ name: 'Rahim Khan', phone: '01812345678' })
    expect((await me()).body.user).toMatchObject({ name: 'Rahim Khan', phone: '01812345678' })
  })

  it('keeps an edited name through later requests, rather than going back to the sign-in name', async () => {
    await patch({ name: 'Rahim Khan' })
    await me()

    expect((await me()).body.user.name).toBe('Rahim Khan')
  })

  it('clears the phone with an empty value', async () => {
    await patch({ phone: '01812345678' })
    const response = await patch({ phone: '' })

    expect(response.body.user.phone).toBe('')
  })

  it('changes only the fields sent', async () => {
    await patch({ phone: '01812345678' })
    const response = await patch({ name: 'Rahim Khan' })

    expect(response.body.user).toMatchObject({ name: 'Rahim Khan', phone: '01812345678' })
  })

  it('returns 400 with a message per field for a bad name or phone', async () => {
    const response = await patch({ name: 'Al', phone: '12345' })

    expect(response.status).toBe(400)
    expect(response.body.error.fields).toEqual({
      name: 'Name must be at least 3 characters.',
      phone: 'Enter an 11-digit Bangladeshi number, like 01712345678.',
    })
  })

  it('ignores attempts to change the email or role', async () => {
    const response = await patch({ name: 'Rahim Khan', email: 'evil@example.com', role: 'admin' })

    expect(response.status).toBe(200)
    expect(response.body.user).toMatchObject({ email: 'rahim@example.com', role: 'player' })
    expect((await me()).body.user).toMatchObject({ email: 'rahim@example.com', role: 'player' })
  })

  it("leaves existing Bookings' details as they were", async () => {
    await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send({
        turfId: 'agrabad-arena',
        sport: 'Football',
        date: '2026-12-11',
        startHour: 20,
        hours: 1,
        name: 'Rahim Uddin',
        phone: '01712345678',
        teamName: 'Port City Strikers',
        players: 10,
      })
    await patch({ name: 'Rahim Khan', phone: '01812345678' })

    const { bookings } = (await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))).body
    expect(bookings[0]).toMatchObject({ name: 'Rahim Uddin', phone: '01712345678' })
  })

  it('returns 401 signed out', async () => {
    expect((await request(app).patch('/api/me').send({ name: 'Rahim Khan' })).status).toBe(401)
  })
})

describe('GET /api/me/summary', () => {
  // Bookings made through the API can't be in the past, so these go straight into the database
  function insertBooking(overrides) {
    return db.connection.collection('bookings').insertOne({
      turfId: 'agrabad-arena',
      turfName: 'Agrabad Arena',
      sport: 'Football',
      date: '2026-12-01',
      startHour: 18,
      hours: 1,
      totalPrice: 1000,
      name: 'Rahim Uddin',
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
      userId: 'uid-rahim',
      status: 'confirmed',
      ...overrides,
    })
  }
  const summary = () => request(app).get('/api/me/summary').set(authHeader(players.rahim))

  it('is empty for a Player with no Played Bookings', async () => {
    const response = await summary()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ playedBookings: 0, favouriteTurf: null })
  })

  it('counts only Played Bookings: not cancelled, not unfinished, not someone else’s', async () => {
    await insertBooking({})
    await insertBooking({ date: '2026-12-02' })
    await insertBooking({ date: '2026-12-03', status: 'cancelled' })
    await insertBooking({ date: '2026-12-11' }) // tomorrow
    await insertBooking({ date: '2026-12-10', startHour: 14, hours: 1 }) // in progress at 14:20
    await insertBooking({ userId: 'uid-karim' })

    expect((await summary()).body.playedBookings).toBe(2)
  })

  it('counts a Booking from the moment its last Slot has ended', async () => {
    await insertBooking({ date: '2026-12-10', startHour: 13, hours: 1 }) // ended 14:00

    expect((await summary()).body.playedBookings).toBe(1)
  })

  it('picks the Turf with the most Played Bookings as the Favourite Turf', async () => {
    await insertBooking({ turfId: 'khulshi-cricket-nets', turfName: 'Khulshi Cricket Ground' })
    await insertBooking({ turfId: 'khulshi-cricket-nets', turfName: 'Khulshi Cricket Ground', date: '2026-12-02' })
    await insertBooking({ date: '2026-12-03' })

    expect((await summary()).body.favouriteTurf).toEqual({ id: 'khulshi-cricket-nets', name: 'Khulshi Cricket Ground' })
  })

  it('breaks a tie with the most recently played Turf', async () => {
    await insertBooking({ date: '2026-12-02' })
    await insertBooking({ turfId: 'khulshi-cricket-nets', turfName: 'Khulshi Cricket Ground', date: '2026-12-05' })

    expect((await summary()).body.favouriteTurf.id).toBe('khulshi-cricket-nets')
  })

  it("uses the Booking's own copy of the Turf name", async () => {
    await insertBooking({ turfName: 'Old Agrabad Name' })
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { name: 'New Name', active: false } })

    expect((await summary()).body.favouriteTurf).toEqual({ id: 'agrabad-arena', name: 'Old Agrabad Name' })
  })

  it('returns 401 signed out', async () => {
    expect((await request(app).get('/api/me/summary')).status).toBe(401)
  })
})
