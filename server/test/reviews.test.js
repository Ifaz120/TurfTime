import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The harness clock is 2026-12-10 14:20 in Chattogram
const TURF = 'agrabad-arena'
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
  clock = new Date('2026-12-10T08:20:00Z')
  await request(app).get('/api/me').set(authHeader(admin))
  await makeAdmin(db.connection, admin.email)
  // Both Players exist, and Rahim has played at Agrabad (a past Booking)
  await request(app).get('/api/me').set(authHeader(players.rahim))
  await request(app).get('/api/me').set(authHeader(players.karim))
})

// Bookings made through the API can't be in the past, so these go straight into the database
function insertBooking(overrides = {}) {
  return db.connection.collection('bookings').insertOne({
    turfId: TURF,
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
    userEmail: 'rahim@example.com',
    status: 'confirmed',
    ...overrides,
  })
}

const write = (body, { player = players.rahim, turfId = TURF } = {}) =>
  request(app).put(`/api/turfs/${turfId}/reviews/mine`).set(authHeader(player)).send(body)
const mine = (player = players.rahim) => request(app).get(`/api/turfs/${TURF}/reviews/mine`).set(authHeader(player))
const list = (query = '') => request(app).get(`/api/turfs/${TURF}/reviews${query}`)

async function playedReview(player, userId, body, at) {
  await insertBooking({ date: '2026-10-01', userId, userEmail: player.email, name: player.name })
  clock = at
  const response = await write(body, { player })
  expect(response.status).toBe(200)
}

describe('PUT /api/turfs/:turfId/reviews/mine', () => {
  it('creates a Review for a Player with a Played Booking there', async () => {
    await insertBooking()

    const response = await write({ rating: 4, text: '  Good floodlights  ' })

    expect(response.status).toBe(200)
    expect(response.body.review).toMatchObject({ rating: 4, text: 'Good floodlights', hidden: false })
  })

  it('edits rather than adds: one Review per Player per Turf', async () => {
    await insertBooking()
    await write({ rating: 4, text: 'Good' })
    await write({ rating: 2, text: 'Worse now' })

    expect(await db.connection.collection('reviews').countDocuments()).toBe(1)
    expect((await mine()).body.review).toMatchObject({ rating: 2, text: 'Worse now' })
  })

  it('keeps one Review when two first submits arrive at once', async () => {
    await insertBooking()

    const responses = await Promise.all([write({ rating: 4 }), write({ rating: 5 })])

    expect(responses.map((response) => response.status)).toEqual([200, 200])
    expect(await db.connection.collection('reviews').countDocuments()).toBe(1)
  })

  it('returns 403 NOT_PLAYED with no Booking at the Turf', async () => {
    const response = await write({ rating: 5 })

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('NOT_PLAYED')
  })

  it.each([
    ['cancelled', { status: 'cancelled' }],
    ['not yet ended', { date: '2026-12-11' }],
    ['in progress', { date: '2026-12-10', startHour: 14 }],
    ['another Turf’s', { turfId: 'khulshi-cricket-nets' }],
    ['another Player’s', { userId: 'uid-karim' }],
  ])('returns 403 when the only Booking is %s', async (_label, overrides) => {
    await insertBooking(overrides)

    expect((await write({ rating: 5 })).status).toBe(403)
  })

  it.each([
    ['rating 0', { rating: 0 }],
    ['rating 6', { rating: 6 }],
    ['a fractional rating', { rating: 3.5 }],
    ['no rating', {}],
    ['501 characters of text', { rating: 5, text: 'a'.repeat(501) }],
  ])('returns 400 for %s', async (_label, body) => {
    await insertBooking()
    const response = await write(body)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_REVIEW')
  })

  it('refuses a Deactivated or unknown Turf', async () => {
    await insertBooking()
    await db.connection.collection('turfs').updateOne({ _id: TURF }, { $set: { active: false } })

    expect((await write({ rating: 5 })).status).toBe(404)
    expect((await write({ rating: 5 }, { turfId: 'no-such-turf' })).status).toBe(404)
  })

  it('returns 401 signed out', async () => {
    expect((await request(app).put(`/api/turfs/${TURF}/reviews/mine`).send({ rating: 5 })).status).toBe(401)
  })
})

describe('GET /api/turfs/:turfId/reviews/mine', () => {
  it('says whether the Player can review, and returns their Review', async () => {
    expect((await mine()).body).toEqual({ review: null, canReview: false })

    await insertBooking()
    expect((await mine()).body).toEqual({ review: null, canReview: true })

    await write({ rating: 5, text: 'Loved it' })
    const { review, canReview } = (await mine()).body
    expect(canReview).toBe(true)
    expect(review).toMatchObject({ rating: 5, text: 'Loved it', hidden: false })
  })

  it('does not let anyone review a Deactivated Turf', async () => {
    await insertBooking()
    await db.connection.collection('turfs').updateOne({ _id: TURF }, { $set: { active: false } })

    expect((await mine()).body.canReview).toBe(false)
  })
})

describe('GET /api/turfs/:turfId/reviews', () => {
  it('lists visible Reviews newest first, with first name and month only, signed out', async () => {
    await playedReview(players.rahim, 'uid-rahim', { rating: 5, text: 'Great' }, new Date('2026-11-05T10:00:00Z'))
    await playedReview(players.karim, 'uid-karim', { rating: 3, text: 'Okay' }, new Date('2026-12-05T10:00:00Z'))

    const response = await list()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      reviews: [
        { firstName: 'Karim', rating: 3, text: 'Okay', month: 'Dec 2026' },
        { firstName: 'Rahim', rating: 5, text: 'Great', month: 'Nov 2026' },
      ],
      nextCursor: null,
    })
  })

  it('never shows email, phone or ids', async () => {
    await playedReview(players.rahim, 'uid-rahim', { rating: 5 }, new Date('2026-12-05T10:00:00Z'))

    const text = JSON.stringify((await list()).body)

    expect(text).not.toMatch(/rahim@|0171|uid-|userId|"id"/)
  })

  it('pages 20 at a time, with every Review shown once', async () => {
    const at = new Date('2026-12-05T10:00:00Z').getTime()
    await db.connection.collection('reviews').insertMany(
      Array.from({ length: 25 }, (_, index) => ({
        turfId: TURF,
        userId: `uid-${index}`,
        rating: 4,
        text: `Review ${index}`,
        hidden: false,
        createdAt: new Date(at + index * 1000),
        updatedAt: new Date(at + index * 1000),
      })),
    )

    const first = (await list()).body
    const second = (await list(`?cursor=${first.nextCursor}`)).body

    expect(first.reviews).toHaveLength(20)
    expect(first.reviews[0].text).toBe('Review 24')
    expect(second.reviews).toHaveLength(5)
    expect(second.reviews.at(-1).text).toBe('Review 0')
    expect(second.nextCursor).toBeNull()
  })

  it('returns 400 for a bad cursor and 404 for an unknown Turf', async () => {
    expect((await list('?cursor=nonsense')).status).toBe(400)
    expect((await request(app).get('/api/turfs/no-such-turf/reviews')).status).toBe(404)
  })
})

describe('ratings on Turfs', () => {
  it('adds the average and count to the Turf list, a single Turf and search results', async () => {
    await playedReview(players.rahim, 'uid-rahim', { rating: 5 }, new Date('2026-12-05T10:00:00Z'))
    await playedReview(players.karim, 'uid-karim', { rating: 4 }, new Date('2026-12-06T10:00:00Z'))
    await insertBooking({ userId: 'uid-x' })
    await db.connection.collection('reviews').insertOne({
      turfId: TURF, userId: 'uid-x', rating: 4, hidden: false, createdAt: new Date(), updatedAt: new Date(),
    })
    clock = new Date('2026-12-10T08:20:00Z')

    const fromList = (await request(app).get('/api/turfs')).body.turfs
    const fromOne = (await request(app).get(`/api/turfs/${TURF}`)).body.turf
    const fromSearch = (await request(app).get('/api/search').query({ date: '2026-12-11', startHour: 20, hours: 1 })).body.results

    // (5 + 4 + 4) / 3 = 4.33, shown as 4.3
    expect(fromList.find((turf) => turf.id === TURF)).toMatchObject({ ratingAverage: 4.3, reviewCount: 3 })
    expect(fromOne).toMatchObject({ ratingAverage: 4.3, reviewCount: 3 })
    expect(fromSearch.find(({ turf }) => turf.id === TURF).turf).toMatchObject({ ratingAverage: 4.3, reviewCount: 3 })
  })

  it('shows no rating for a Turf without Reviews', async () => {
    const turf = (await request(app).get(`/api/turfs/${TURF}`)).body.turf

    expect(turf).toMatchObject({ ratingAverage: null, reviewCount: 0 })
  })
})

describe('moderating Reviews', () => {
  async function oneReview() {
    await playedReview(players.rahim, 'uid-rahim', { rating: 1, text: 'Rude words' }, new Date('2026-12-05T10:00:00Z'))
    return (await db.connection.collection('reviews').findOne({}))._id.toString()
  }
  const hide = (id, as = admin) => request(app).post(`/api/admin/reviews/${id}/hide`).set(authHeader(as))
  const unhide = (id, as = admin) => request(app).post(`/api/admin/reviews/${id}/unhide`).set(authHeader(as))

  it('lets an Admin see every Review, filtered by Turf and hidden', async () => {
    const id = await oneReview()
    await hide(id)

    const all = await request(app).get('/api/admin/reviews').set(authHeader(admin))
    const hidden = await request(app).get('/api/admin/reviews?hidden=true').set(authHeader(admin))
    const visible = await request(app).get('/api/admin/reviews?hidden=false').set(authHeader(admin))
    const otherTurf = await request(app).get('/api/admin/reviews?turfId=khulshi-cricket-nets').set(authHeader(admin))

    expect(all.body.reviews).toHaveLength(1)
    expect(all.body.reviews[0]).toMatchObject({ id, turfName: 'Agrabad Arena', reviewer: 'Rahim Uddin', rating: 1, hidden: true })
    expect(hidden.body.reviews).toHaveLength(1)
    expect(visible.body.reviews).toHaveLength(0)
    expect(otherTurf.body.reviews).toHaveLength(0)
  })

  it('hides a Review from the public list and the average, without deleting it, and unhides it', async () => {
    const id = await oneReview()

    expect((await hide(id)).body.review.hidden).toBe(true)
    expect((await list()).body.reviews).toEqual([])
    expect((await request(app).get(`/api/turfs/${TURF}`)).body.turf).toMatchObject({ ratingAverage: null, reviewCount: 0 })
    expect(await db.connection.collection('reviews').countDocuments()).toBe(1)

    expect((await unhide(id)).body.review.hidden).toBe(false)
    expect((await list()).body.reviews).toHaveLength(1)
  })

  it('still shows a hidden Review to its author, marked hidden, and keeps it hidden after an edit', async () => {
    const id = await oneReview()
    await hide(id)

    expect((await mine()).body.review).toMatchObject({ rating: 1, hidden: true })
    clock = new Date('2026-12-10T08:20:00Z')
    const edited = await write({ rating: 5, text: 'Polite now' })

    expect(edited.body.review.hidden).toBe(true)
    expect((await list()).body.reviews).toEqual([])
  })

  it('is Admin-only', async () => {
    const id = await oneReview()

    expect((await hide(id, players.rahim)).status).toBe(403)
    expect((await unhide(id, players.rahim)).status).toBe(403)
    expect((await request(app).get('/api/admin/reviews').set(authHeader(players.rahim))).status).toBe(403)
    expect((await request(app).post(`/api/admin/reviews/${id}/hide`)).status).toBe(401)
  })

  it('returns 404 for an unknown Review', async () => {
    expect((await hide('64b7f0f0f0f0f0f0f0f0f0f0')).status).toBe(404)
    expect((await hide('nonsense')).status).toBe(404)
  })
})
