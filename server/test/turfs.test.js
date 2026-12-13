import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { seedTurfs } from '../src/seedTurfs.js'
import { buildApp, startDatabase } from './harness.js'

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

describe('GET /api/turfs', () => {
  it('lists the three starter Turfs with their details', async () => {
    const response = await request(app).get('/api/turfs')

    expect(response.status).toBe(200)
    expect(response.body.turfs.map((turf) => turf.id).sort()).toEqual([
      'agrabad-arena',
      'halishahar-sports-hub',
      'khulshi-cricket-nets',
    ])
    expect(response.body.turfs.find((turf) => turf.id === 'agrabad-arena')).toEqual({
      id: 'agrabad-arena',
      name: 'Agrabad Arena',
      location: 'Agrabad C/A, Chattogram',
      sports: ['Football'],
      image:
        'https://images.unsplash.com/photo-1624880357913-a8539238245b?auto=format&fit=crop&w=900&h=600&q=70',
      dayRate: 1500,
      peakRate: 2500,
      description:
        'A 7-a-side artificial grass pitch with bright floodlights, close to Agrabad access road.',
      amenities: ['Floodlights', 'Changing room', 'Parking', 'Drinking water'],
      active: true,
      ratingAverage: null,
      reviewCount: 0,
    })
  })
})

describe('GET /api/turfs/:turfId', () => {
  it('returns one Turf', async () => {
    const response = await request(app).get('/api/turfs/khulshi-cricket-nets')

    expect(response.status).toBe(200)
    expect(response.body.turf).toMatchObject({
      id: 'khulshi-cricket-nets',
      name: 'Khulshi Cricket Ground',
      sports: ['Cricket'],
      dayRate: 1200,
      peakRate: 2000,
    })
  })

  it('returns 404 with the API error shape for an unknown id', async () => {
    const response = await request(app).get('/api/turfs/no-such-turf')

    expect(response.status).toBe(404)
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'There is no turf at this address.' },
    })
  })
})

describe('Deactivated Turfs', () => {
  beforeEach(async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { active: false } })
  })

  it('are left out of the list', async () => {
    const response = await request(app).get('/api/turfs')
    expect(response.body.turfs.map((turf) => turf.id)).not.toContain('agrabad-arena')
    expect(response.body.turfs).toHaveLength(2)
  })

  it('are not found by id', async () => {
    const response = await request(app).get('/api/turfs/agrabad-arena')
    expect(response.status).toBe(404)
  })
})

describe('seedTurfs', () => {
  it('changes nothing when run a second time', async () => {
    const before = await request(app).get('/api/turfs')

    expect(await seedTurfs(db.connection)).toEqual({ created: 0, updated: 0 })

    const after = await request(app).get('/api/turfs')
    expect(after.body).toEqual(before.body)
  })
})

describe('unknown endpoints', () => {
  it('return 404 with the API error shape', async () => {
    const response = await request(app).get('/api/nothing-here')
    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })
})

describe('seedTurfs after a Turf is deactivated', () => {
  it('leaves the Deactivated Turf hidden', async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { active: false } })

    await seedTurfs(db.connection)

    const response = await request(app).get('/api/turfs/agrabad-arena')
    expect(response.status).toBe(404)
  })
})

describe('seedTurfs after an Admin edits a starter Turf', () => {
  it('keeps the edits', async () => {
    await db.connection
      .collection('turfs')
      .updateOne({ _id: 'agrabad-arena' }, { $set: { name: 'Agrabad Arena Pro', peakRate: 3000 } })

    expect(await seedTurfs(db.connection)).toEqual({ created: 0, updated: 0 })

    const response = await request(app).get('/api/turfs/agrabad-arena')
    expect(response.body.turf).toMatchObject({ name: 'Agrabad Arena Pro', peakRate: 3000 })
  })

  it('still adds a starter Turf that is missing', async () => {
    await db.connection.collection('turfs').deleteOne({ _id: 'agrabad-arena' })

    expect(await seedTurfs(db.connection)).toEqual({ created: 1, updated: 0 })
  })
})
