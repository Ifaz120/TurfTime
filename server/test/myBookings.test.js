import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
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

describe('GET /api/bookings/mine', () => {
  it("returns only the caller's Bookings, each with its Cancellation cutoff", async () => {
    await book(players.rahim, { startHour: 8 })
    await book(players.karim, { startHour: 12 })
    await book(players.rahim, { startHour: 20, hours: 1 })

    const response = await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))

    expect(response.status).toBe(200)
    expect(
      response.body.bookings.map(({ startHour, name, cancellationCutoff }) => ({
        startHour,
        name,
        cancellationCutoff,
      })),
    ).toEqual([
      // 8 AM Chattogram is 02:00 UTC; 6 hours earlier is 20:00 UTC the day before
      { startHour: 8, name: 'Rahim Uddin', cancellationCutoff: '2026-12-10T20:00:00.000Z' },
      { startHour: 20, name: 'Rahim Uddin', cancellationCutoff: '2026-12-11T08:00:00.000Z' },
    ])
  })

  it('returns an empty list for a Player with no Bookings', async () => {
    const response = await request(app).get('/api/bookings/mine').set(authHeader(players.karim))
    expect(response.body).toEqual({ bookings: [] })
  })

  it('returns 401 signed out', async () => {
    const response = await request(app).get('/api/bookings/mine')
    expect(response.status).toBe(401)
  })
})
