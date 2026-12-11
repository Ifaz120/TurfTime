import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { seedTurfs } from '../src/seedTurfs.js'
import { buildApp, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
const TODAY = '2026-12-10'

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

describe('GET /api/turfs/:turfId/availability', () => {
  it('returns no taken hours for a Turf with no Bookings, signed out', async () => {
    const response = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TODAY}`)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ turfId: 'agrabad-arena', date: TODAY, bookedHours: [], unavailableHours: [] })
  })

  it.each([
    ['yesterday', '2026-12-09'],
    ['8 days ahead', '2026-12-17'],
    ['not a real date', '2026-02-30'],
    ['missing', ''],
  ])('returns 400 for a date that is %s', async (_label, date) => {
    const response = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${date}`)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_DATE')
  })

  it('returns 404 for an unknown Turf', async () => {
    const response = await request(app).get(`/api/turfs/no-such-turf/availability?date=${TODAY}`)
    expect(response.status).toBe(404)
  })

  it('returns 404 for a Deactivated Turf', async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { active: false } })

    const response = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${TODAY}`)
    expect(response.status).toBe(404)
  })
})
