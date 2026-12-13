import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
const TOMORROW = '2026-12-11'
const admin = players.karim

const newTurf = {
  name: 'GEC Circle Turf',
  location: 'GEC Circle, Chattogram',
  sports: ['Football'],
  dayRate: 1200,
  peakRate: 2000,
  image: 'https://example.com/gec.jpg',
  description: 'A new 6-a-side Turf.',
  amenities: ['Floodlights', 'Parking'],
}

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

function addTurf(body, as = admin) {
  return request(app).post('/api/admin/turfs').set(authHeader(as)).send(body)
}

function editTurf(id, body) {
  return request(app).patch(`/api/admin/turfs/${id}`).set(authHeader(admin)).send(body)
}

async function adminTurfIds() {
  const response = await request(app).get('/api/admin/turfs').set(authHeader(admin))
  return response.body.turfs.map((turf) => [turf.id, turf.active])
}

async function publicTurfIds() {
  const response = await request(app).get('/api/turfs')
  return response.body.turfs.map((turf) => turf.id)
}

describe('POST /api/admin/turfs', () => {
  it('adds a bookable Turf whose id is made from its name', async () => {
    const response = await addTurf({ ...newTurf, name: '  GEC Circle Turf ', amenities: [' Parking '] })

    expect(response.status).toBe(201)
    expect(response.body.turf).toMatchObject({
      ...newTurf,
      id: 'gec-circle-turf',
      name: 'GEC Circle Turf',
      amenities: ['Parking'],
      active: true,
    })
    expect(await publicTurfIds()).toContain('gec-circle-turf')
    const availability = await request(app).get('/api/turfs/gec-circle-turf/availability').query({ date: TOMORROW })
    expect(availability.status).toBe(200)
  })

  it('makes the id from the name, whatever id is sent', async () => {
    const response = await addTurf({ ...newTurf, id: 'my-own-id', _id: 'other' })
    expect(response.body.turf.id).toBe('gec-circle-turf')
  })

  it('accepts rates sent as text from a form', async () => {
    const response = await addTurf({ ...newTurf, dayRate: '1200', peakRate: '2000' })
    expect(response.body.turf).toMatchObject({ dayRate: 1200, peakRate: 2000 })
  })

  it('returns 400 when the name has nothing to make an id from', async () => {
    const response = await addTurf({ ...newTurf, name: '!!!' })

    expect(response.status).toBe(400)
    expect(response.body.error.fields).toHaveProperty('name')
  })

  it('returns 409 TURF_EXISTS when the name gives an id already taken', async () => {
    const response = await addTurf({ ...newTurf, name: 'Agrabad  ARENA!' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('TURF_EXISTS')
  })

  it('returns 400 INVALID_TURF with a message per field', async () => {
    const response = await addTurf({ ...newTurf, name: '', dayRate: 0, image: 'gec.jpg' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_TURF')
    expect(Object.keys(response.body.error.fields).sort()).toEqual(['dayRate', 'image', 'name'])
  })

  it('returns 403 NOT_ADMIN for a Player', async () => {
    const response = await addTurf(newTurf, players.rahim)
    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('NOT_ADMIN_OR_OWNER')
  })
})

describe('GET /api/admin/turfs', () => {
  it('lists every Turf, deactivated ones too', async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'khulshi-cricket-nets' }, { $set: { active: false } })

    expect(await adminTurfIds()).toEqual([
      ['agrabad-arena', true],
      ['halishahar-sports-hub', true],
      ['khulshi-cricket-nets', false],
    ])
  })
})

function bookAgrabad() {
  return request(app)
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
    })
}

async function rahimsBookings() {
  const response = await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))
  return response.body.bookings
}

describe('PATCH /api/admin/turfs/:id', () => {
  it('edits details and rates but never the id, and leaves existing Bookings as they were', async () => {
    const booked = (await bookAgrabad()).body.booking

    const response = await editTurf('agrabad-arena', {
      id: 'new-id',
      name: 'Agrabad Arena Pro',
      peakRate: 3000,
      dayRate: 1800,
      amenities: ['Floodlights'],
    })

    expect(response.status).toBe(200)
    expect(response.body.turf).toMatchObject({
      id: 'agrabad-arena',
      name: 'Agrabad Arena Pro',
      location: 'Agrabad C/A, Chattogram',
      dayRate: 1800,
      peakRate: 3000,
      amenities: ['Floodlights'],
    })
    const [seen] = await rahimsBookings()
    expect(seen).toMatchObject({ turfName: 'Agrabad Arena', totalPrice: booked.totalPrice, status: 'confirmed' })
  })

  it('returns 400 INVALID_TURF with a message per field, changing nothing', async () => {
    const response = await editTurf('agrabad-arena', { peakRate: 12.5, sports: [] })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_TURF')
    expect(Object.keys(response.body.error.fields).sort()).toEqual(['peakRate', 'sports'])
    const turf = (await request(app).get('/api/turfs/agrabad-arena')).body.turf
    expect(turf.peakRate).toBe(2500)
  })

  it('lets a Turf be renamed to a name with no Latin letters, keeping its id', async () => {
    const response = await editTurf('agrabad-arena', { name: 'আগ্রাবাদ এরিনা' })

    expect(response.status).toBe(200)
    expect(response.body.turf).toMatchObject({ id: 'agrabad-arena', name: 'আগ্রাবাদ এরিনা' })
  })

  it('returns 400 for a description that is not text', async () => {
    const response = await editTurf('agrabad-arena', { description: { text: 'x' } })

    expect(response.status).toBe(400)
    expect(response.body.error.fields).toHaveProperty('description')
  })

  it('deactivates without re-checking details it was not sent', async () => {
    await db.connection.collection('turfs').updateOne({ _id: 'agrabad-arena' }, { $set: { image: 'old.jpg' } })

    const response = await editTurf('agrabad-arena', { active: false })

    expect(response.status).toBe(200)
    expect(response.body.turf.active).toBe(false)
  })

  it('returns 404 for an unknown Turf', async () => {
    expect((await editTurf('no-such-turf', { name: 'X Turf' })).status).toBe(404)
  })

  it('deactivates a Turf: hidden from Players and refusing new Bookings, while its Bookings stay', async () => {
    await bookAgrabad()

    const response = await editTurf('agrabad-arena', { active: false })

    expect(response.body.turf.active).toBe(false)
    expect(await publicTurfIds()).not.toContain('agrabad-arena')
    expect((await request(app).get('/api/turfs/agrabad-arena')).status).toBe(404)
    expect((await bookAgrabad()).status).toBe(400)
    const [seen] = await rahimsBookings()
    expect(seen.status).toBe('confirmed')
    expect(await adminTurfIds()).toContainEqual(['agrabad-arena', false])
  })

  it('reactivates a Turf', async () => {
    await editTurf('agrabad-arena', { active: false })

    await editTurf('agrabad-arena', { active: true })

    expect(await publicTurfIds()).toContain('agrabad-arena')
    expect((await bookAgrabad()).status).toBe(201)
  })

  it('returns 400 when active is not true or false', async () => {
    const response = await editTurf('agrabad-arena', { active: 'no' })
    expect(response.status).toBe(400)
    expect(response.body.error.fields).toHaveProperty('active')
  })

  it('removing a sport leaves existing Bookings for it valid', async () => {
    await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send({
        turfId: 'halishahar-sports-hub',
        sport: 'Cricket',
        date: TOMORROW,
        startHour: 9,
        hours: 1,
        name: 'Rahim Uddin',
        phone: '01712345678',
        teamName: 'Hub XI',
        players: 11,
      })

    await editTurf('halishahar-sports-hub', { sports: ['Football'] })

    const [seen] = await rahimsBookings()
    expect(seen).toMatchObject({ sport: 'Cricket', status: 'confirmed' })
  })
})

it('has no way to delete a Turf', async () => {
  const response = await request(app).delete('/api/admin/turfs/agrabad-arena').set(authHeader(admin))
  expect(response.status).toBe(404)
  expect(await adminTurfIds()).toContainEqual(['agrabad-arena', true])
})

it('gives a new Turf an empty list of owners, sent to no one yet', async () => {
  const response = await addTurf(newTurf)
  expect(response.body.turf).not.toHaveProperty('ownerIds')

  const stored = await db.connection.collection('turfs').findOne({ _id: 'gec-circle-turf' })
  expect(stored.ownerIds).toEqual([])
})
