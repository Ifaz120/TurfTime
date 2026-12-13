import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
const TOMORROW = '2026-12-11'
const admin = players.karim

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
  await request(app).get('/api/me').set(authHeader(admin)) // signs in once
  await makeAdmin(db.connection, admin.email)
})

async function book(overrides, onApp = app) {
  const response = await request(onApp)
    .post('/api/bookings')
    .set(authHeader(players.rahim))
    .send({
      turfId: 'agrabad-arena',
      sport: 'Football',
      date: TOMORROW,
      startHour: 17,
      hours: 1,
      name: 'Rahim Uddin',
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
      ...overrides,
    })
  expect(response.status).toBe(201)
  return response.body.booking
}

function listBookings(query, onApp = app) {
  return request(onApp).get('/api/admin/bookings').query(query).set(authHeader(admin))
}

describe('GET /api/admin/bookings', () => {
  it("lists the day's Bookings, cancelled ones too, sorted by Turf then start hour", async () => {
    await book({ startHour: 20 })
    await book({ turfId: 'halishahar-sports-hub', sport: 'Cricket', startHour: 9, teamName: 'Hub XI' })
    const cancelled = await book({ startHour: 15 })
    await request(app).post(`/api/bookings/${cancelled.id}/cancel`).set(authHeader(players.rahim))
    await book({ date: '2026-12-12', startHour: 18 }) // another day

    const response = await listBookings({ date: TOMORROW })

    expect(response.status).toBe(200)
    expect(
      response.body.bookings.map((b) => [b.turfName, b.startHour, b.status, b.cancelledBy ?? null]),
    ).toEqual([
      ['Agrabad Arena', 15, 'cancelled', 'player'],
      ['Agrabad Arena', 20, 'confirmed', null],
      ['Halishahar Sports Hub', 9, 'confirmed', null],
    ])
    expect(response.body.bookings[2]).toMatchObject({
      name: 'Rahim Uddin',
      phone: '01712345678',
      teamName: 'Hub XI',
      players: 10,
      totalPrice: expect.any(Number),
      sport: 'Cricket',
    })
  })

  it('narrows the list to one Turf', async () => {
    await book({ startHour: 20 })
    await book({ turfId: 'halishahar-sports-hub', sport: 'Cricket', startHour: 9 })

    const response = await listBookings({ date: TOMORROW, turfId: 'halishahar-sports-hub' })

    expect(response.body.bookings.map((b) => [b.turfId, b.startHour])).toEqual([['halishahar-sports-hub', 9]])
  })

  it('shows past dates', async () => {
    await book({ startHour: 20 })
    const aWeekLater = buildApp(db.connection, { now: () => new Date('2026-12-18T08:20:00Z') })

    const response = await listBookings({ date: TOMORROW }, aWeekLater)

    expect(response.status).toBe(200)
    expect(response.body.bookings).toHaveLength(1)
  })

  it('returns an empty list for a day with no Bookings', async () => {
    const response = await listBookings({ date: TOMORROW })
    expect(response.body).toEqual({ bookings: [] })
  })

  it.each([undefined, '11-12-2026', '2026-02-30'])('returns 400 INVALID_DATE for the date %s', async (date) => {
    const response = await listBookings({ date })
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_DATE')
  })

  it('returns 401 signed out', async () => {
    const response = await request(app).get('/api/admin/bookings').query({ date: TOMORROW })
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('returns 403 NOT_ADMIN for a Player', async () => {
    const response = await request(app)
      .get('/api/admin/bookings')
      .query({ date: TOMORROW })
      .set(authHeader(players.rahim))
    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('NOT_ADMIN_OR_OWNER')
  })
})
