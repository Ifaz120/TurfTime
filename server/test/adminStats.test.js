import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram. The week below is 10 to 16 Dec:
// 7 days of 18 open hours, so 126 open hours per Turf before Blocks.
const FROM = '2026-12-10'
const TO = '2026-12-16'
const admin = players.karim

let db
let app

beforeAll(async () => {
  db = await startDatabase()
  app = buildApp(db.connection)
})

afterAll(() => db.stop())

function asAdmin(method, path) {
  return request(app)[method](path).set(authHeader(admin))
}

async function book(turfId, date, startHour, hours, sport = 'Football') {
  const response = await request(app)
    .post('/api/bookings')
    .set(authHeader(players.rahim))
    .send({
      turfId,
      sport,
      date,
      startHour,
      hours,
      name: 'Rahim Uddin',
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
    })
  expect(response.status).toBe(201)
  return response.body.booking
}

async function block(body) {
  const response = await asAdmin('post', '/api/admin/blocks').send({ reason: 'Maintenance', ...body })
  expect(response.status).toBe(201)
}

// The fixed data set, made through the API as an Admin and a Player would
beforeEach(async () => {
  await db.reset()
  await seedTurfs(db.connection)
  await request(app).get('/api/me').set(authHeader(admin)) // signs in once
  await makeAdmin(db.connection, admin.email)

  // Agrabad Arena (day ৳1,500, peak ৳2,500 from 6 PM)
  await book('agrabad-arena', '2026-12-11', 17, 2) // ৳1,500 + ৳2,500 = ৳4,000
  await book('agrabad-arena', '2026-12-12', 10, 3) // 3 × ৳1,500 = ৳4,500
  const cancelled = await book('agrabad-arena', '2026-12-12', 20, 1) // ৳2,500, then cancelled
  await request(app).post(`/api/bookings/${cancelled.id}/cancel`).set(authHeader(players.rahim))
  await block({ turfId: 'agrabad-arena', date: '2026-12-13', wholeDay: true }) // 18 hours

  // Khulshi Cricket Ground: no Bookings, one 2-hour Block, and one Block after the range
  await block({ turfId: 'khulshi-cricket-nets', date: '2026-12-14', startHour: 9, hours: 2 })
  await block({ turfId: 'khulshi-cricket-nets', date: '2026-12-20', startHour: 9, hours: 4 })

  // Halishahar Sports Hub (peak ৳3,000): booked, then deactivated
  await book('halishahar-sports-hub', '2026-12-11', 18, 3) // 3 × ৳3,000 = ৳9,000
  await asAdmin('patch', '/api/admin/turfs/halishahar-sports-hub').send({ active: false })

  // A deactivated Turf with no Bookings: left out
  await asAdmin('post', '/api/admin/turfs').send({
    name: 'Patenga Pitch',
    location: 'Patenga, Chattogram',
    sports: ['Football'],
    dayRate: 1000,
    peakRate: 1500,
    image: 'https://example.com/patenga.jpg',
  })
  await asAdmin('patch', '/api/admin/turfs/patenga-pitch').send({ active: false })
})

function stats(from = FROM, to = TO) {
  return asAdmin('get', `/api/admin/stats?from=${from}&to=${to}`)
}

describe('GET /api/admin/stats', () => {
  it('gives each Turf its Bookings, booked hours, Expected revenue and Occupancy, and a total', async () => {
    const response = await stats()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      from: FROM,
      to: TO,
      days: 7,
      turfs: [
        {
          turfId: 'agrabad-arena',
          name: 'Agrabad Arena',
          active: true,
          bookings: 2,
          bookedHours: 5,
          expectedRevenue: 8500,
          paidOnline: 0,
          blockedHours: 18,
          openHours: 108,
          occupancy: 5 / 108,
        },
        {
          turfId: 'halishahar-sports-hub',
          name: 'Halishahar Sports Hub',
          active: false,
          bookings: 1,
          bookedHours: 3,
          expectedRevenue: 9000,
          paidOnline: 0,
          blockedHours: 0,
          openHours: 126,
          occupancy: 3 / 126,
        },
        {
          turfId: 'khulshi-cricket-nets',
          name: 'Khulshi Cricket Ground',
          active: true,
          bookings: 0,
          bookedHours: 0,
          expectedRevenue: 0,
          paidOnline: 0,
          blockedHours: 2,
          openHours: 124,
          occupancy: 0,
        },
      ],
      total: {
        bookings: 3,
        bookedHours: 8,
        expectedRevenue: 17500,
        paidOnline: 0,
        blockedHours: 20,
        openHours: 358,
        occupancy: 8 / 358,
      },
    })
  })

  it('counts only the dates in the range', async () => {
    const response = await stats('2026-12-12', '2026-12-12')

    const agrabad = response.body.turfs.find((turf) => turf.turfId === 'agrabad-arena')
    expect(agrabad).toMatchObject({ bookings: 1, bookedHours: 3, expectedRevenue: 4500, openHours: 18 })
    // Halishahar is deactivated and has no Bookings on the 12th
    expect(response.body.turfs.map((turf) => turf.turfId)).toEqual(['agrabad-arena', 'khulshi-cricket-nets'])
  })

  it('has no Occupancy for a Turf Blocked for the whole range', async () => {
    const response = await stats('2026-12-13', '2026-12-13')

    const agrabad = response.body.turfs.find((turf) => turf.turfId === 'agrabad-arena')
    expect(agrabad).toMatchObject({ openHours: 0, occupancy: null })
  })

  it('leaves out a Deactivated Turf whose Bookings in the range were all cancelled', async () => {
    const booking = await book('khulshi-cricket-nets', '2026-12-15', 9, 1, 'Cricket')
    await request(app).post(`/api/bookings/${booking.id}/cancel`).set(authHeader(players.rahim))
    await asAdmin('patch', '/api/admin/turfs/khulshi-cricket-nets').send({ active: false })

    const response = await stats()

    expect(response.body.turfs.map((turf) => turf.turfId)).toEqual(['agrabad-arena', 'halishahar-sports-hub'])
  })

  it('takes a range of exactly 366 days', async () => {
    const response = await stats('2026-06-01', '2027-06-01')

    expect(response.status).toBe(200)
    expect(response.body.days).toBe(366)
    expect(response.body.total).toMatchObject({ bookings: 3, expectedRevenue: 17500 })
  })

  it.each([
    ['over 366 days', '2026-01-01', '2027-01-02'],
    ['an end before the start', '2026-12-16', '2026-12-10'],
    ['a missing date', '', TO],
  ])('returns 400 INVALID_RANGE for %s', async (_label, from, to) => {
    const response = await stats(from, to)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_RANGE')
  })

  it('returns 403 for a Player', async () => {
    const response = await request(app).get(`/api/admin/stats?from=${FROM}&to=${TO}`).set(authHeader(players.rahim))
    expect(response.status).toBe(403)
  })
})
