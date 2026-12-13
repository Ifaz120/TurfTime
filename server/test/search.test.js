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

function search(params) {
  return request(app).get('/api/search').query({ date: TOMORROW, startHour: 20, hours: 2, ...params })
}

function book(player, overrides) {
  return request(app)
    .post('/api/bookings')
    .set(authHeader(player))
    .send({
      turfId: 'agrabad-arena',
      sport: 'Football',
      date: TOMORROW,
      startHour: 20,
      hours: 2,
      name: player.name,
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
      ...overrides,
    })
}

// A Block is a Slot of kind 'block' for each hour (an Admin makes these through the API;
// here we only need their effect on search)
function blockHours(turfId, hours, date = TOMORROW) {
  return db.connection.collection('slots').insertMany(hours.map((hour) => ({ turfId, date, hour, kind: 'block' })))
}

const statusOf = (body) => Object.fromEntries(body.results.map(({ turf, status }) => [turf.id, status]))

describe('GET /api/search', () => {
  it('lists every active Turf as open when nothing is taken, signed out', async () => {
    const response = await search()

    expect(response.status).toBe(200)
    expect(statusOf(response.body)).toEqual({
      'agrabad-arena': 'open',
      'halishahar-sports-hub': 'open',
      'khulshi-cricket-nets': 'open',
    })
    expect(response.body.results[0].alternatives).toBeUndefined()
  })

  it('marks a Turf taken when any hour of the range is booked, and puts open Turfs first', async () => {
    await book(players.rahim, { startHour: 21, hours: 1 }) // only the second hour of 8–10 PM

    const response = await search()

    expect(statusOf(response.body)['agrabad-arena']).toBe('taken')
    expect(response.body.results.map(({ turf }) => turf.id)).toEqual([
      'halishahar-sports-hub',
      'khulshi-cricket-nets',
      'agrabad-arena',
    ])
  })

  it('treats Blocked hours as not Open', async () => {
    await blockHours('halishahar-sports-hub', [20])

    const response = await search()

    expect(statusOf(response.body)['halishahar-sports-hub']).toBe('taken')
  })

  it('offers up to two nearby start times that fit the whole Booking, nearest first', async () => {
    await book(players.rahim, { startHour: 20, hours: 2 })

    const response = await search()
    const agrabad = response.body.results.find(({ turf }) => turf.id === 'agrabad-arena')

    // 7 PM and 9 PM touch the Booking; 6 PM and 10 PM are both 2 hours away, so the earlier comes first
    expect(agrabad.alternatives).toEqual([18, 22])
  })

  it('never offers alternatives over booked or Blocked hours, past hours or past midnight', async () => {
    await book(players.rahim, { startHour: 20, hours: 2 })
    await blockHours('agrabad-arena', [22])

    const response = await search()
    const agrabad = response.body.results.find(({ turf }) => turf.id === 'agrabad-arena')

    expect(agrabad.alternatives).toEqual([18])
  })

  it('gives an empty list when nothing nearby is Open', async () => {
    await book(players.rahim, { startHour: 18, hours: 3 })
    await book(players.karim, { startHour: 21, hours: 3 })

    const response = await search({ hours: 1, startHour: 20 })
    const agrabad = response.body.results.find(({ turf }) => turf.id === 'agrabad-arena')

    expect(agrabad.status).toBe('taken')
    expect(agrabad.alternatives).toEqual([])
  })

  it('does not offer past hours today', async () => {
    // 14:20 now: the 1 PM hour is over, the 2 PM hour is in progress and still bookable
    await book(players.rahim, { date: TODAY, startHour: 15, hours: 1 })

    const response = await search({ date: TODAY, startHour: 15, hours: 1 })
    const agrabad = response.body.results.find(({ turf }) => turf.id === 'agrabad-arena')

    expect(agrabad.alternatives).toEqual([14, 16])
  })

  it('filters by sport and leaves out Deactivated Turfs', async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { active: false } })

    const response = await search({ sport: 'Football' })

    expect(Object.keys(statusOf(response.body))).toEqual(['halishahar-sports-hub'])
  })

  it('holds no user ids, Booking ids or Block reasons', async () => {
    await book(players.rahim)
    await blockHours('khulshi-cricket-nets', [20])

    const response = await search()
    const text = JSON.stringify(response.body)

    expect(text).not.toContain('uid-rahim')
    expect(text).not.toContain('rahim@example.com')
    expect(text).not.toMatch(/bookingId|userId|reason/)
  })

  it.each([
    ['a date in the past', { date: '2026-12-09' }],
    ['a date beyond the window', { date: '2026-12-17' }],
    ['a missing date', { date: '' }],
    ['a range that is already past', { date: TODAY, startHour: 9 }],
    ['a range past midnight', { startHour: 23, hours: 2 }],
    ['a start before opening', { startHour: 3 }],
    ['0 hours', { hours: 0 }],
    ['4 hours', { hours: 4 }],
    ['hours that are not a number', { hours: 'two' }],
    ['an unknown sport', { sport: 'Tennis' }],
  ])('returns 400 for %s', async (_label, params) => {
    const response = await search(params)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_SEARCH')
  })
})
