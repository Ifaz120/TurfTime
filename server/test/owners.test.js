import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAdmin, removeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, createRecordingSender, players, startDatabase } from './harness.js'

// The clock starts at 2026-12-10 14:20 in Chattogram. Agrabad Arena is Sana's Turf.
const TOMORROW = '2026-12-11'
const NOW = new Date('2026-12-10T08:20:00Z')
const REASON = 'Floodlights are being repaired.'
const admin = players.karim
const owner = players.sana
const player = players.rahim
const MINE = 'agrabad-arena'
const NOT_MINE = 'khulshi-cricket-nets'

let db
let app
let clock
let sender

beforeAll(async () => {
  db = await startDatabase()
})

afterAll(() => db.stop())

beforeEach(async () => {
  await db.reset()
  await seedTurfs(db.connection)
  clock = NOW
  sender = createRecordingSender()
  app = buildApp(db.connection, { now: () => clock, emailSender: sender })
  for (const person of [admin, owner, player]) await request(app).get('/api/me').set(authHeader(person))
  await makeAdmin(db.connection, admin.email)
})

const as = (person) => (method, path) => request(app)[method](`/api${path}`).set(authHeader(person))
const asAdmin = as(admin)
const asOwner = as(owner)
const asPlayer = as(player)

const assign = (turfId = MINE, email = owner.email) => asAdmin('post', `/admin/turfs/${turfId}/owners`).send({ email })
const roleOf = async (person) => (await as(person)('get', '/me')).body.user.role

function book(turfId = MINE, startHour = 17) {
  return asPlayer('post', '/bookings').send({
    turfId,
    sport: turfId === NOT_MINE ? 'Cricket' : 'Football',
    date: TOMORROW,
    startHour,
    hours: 2,
    name: player.name,
    phone: '01712345678',
    teamName: 'Port City Strikers',
    players: 10,
  })
}

describe('assigning and removing owners', () => {
  it('makes a Player an owner of the Turf, by email', async () => {
    const response = await assign()

    expect(response.status).toBe(201)
    expect(response.body.owners).toEqual([{ uid: 'uid-sana', name: 'Sana Chowdhury', email: 'sana@example.com' }])
    expect(await roleOf(owner)).toBe('owner')
    expect((await asAdmin('get', `/admin/turfs/${MINE}/owners`)).body.owners).toHaveLength(1)
  })

  it('never shows owners in the public Turf data', async () => {
    await assign()

    const turf = (await request(app).get(`/api/turfs/${MINE}`)).body.turf
    expect(JSON.stringify(turf)).not.toMatch(/ownerIds|uid-sana/)
  })

  it('allows several owners on a Turf, and several Turfs for an owner', async () => {
    await assign(MINE)
    await assign(NOT_MINE)
    await assign(MINE, player.email)

    expect((await asAdmin('get', `/admin/turfs/${MINE}/owners`)).body.owners).toHaveLength(2)
    expect((await asOwner('get', '/admin/turfs')).body.turfs.map((turf) => turf.id).sort()).toEqual([MINE, NOT_MINE])
  })

  it('is idempotent', async () => {
    await assign()
    await assign()

    expect((await asAdmin('get', `/admin/turfs/${MINE}/owners`)).body.owners).toHaveLength(1)
  })

  it('refuses someone who has not signed in yet', async () => {
    const response = await assign(MINE, 'nobody@example.com')

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('NO_SUCH_USER')
  })

  it('refuses to assign an Admin, and leaves their role alone', async () => {
    const response = await assign(MINE, admin.email)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('IS_ADMIN')
    expect(await roleOf(admin)).toBe('admin')
  })

  it('returns 404 for an unknown Turf', async () => {
    expect((await assign('no-such-turf')).status).toBe(404)
  })

  it('is Admin-only: not for owners or Players', async () => {
    await assign()

    expect((await asOwner('post', `/admin/turfs/${MINE}/owners`).send({ email: player.email })).status).toBe(403)
    expect((await asPlayer('post', `/admin/turfs/${MINE}/owners`).send({ email: player.email })).status).toBe(403)
    expect((await asOwner('get', `/admin/turfs/${MINE}/owners`)).status).toBe(403)
    expect((await asOwner('delete', `/admin/turfs/${MINE}/owners/uid-sana`)).status).toBe(403)
    expect(await roleOf(player)).toBe('player')
  })

  it('sends an owner back to Player when their last Turf is removed, and takes effect at once', async () => {
    await assign(MINE)
    await assign(NOT_MINE)

    await asAdmin('delete', `/admin/turfs/${MINE}/owners/uid-sana`)
    expect(await roleOf(owner)).toBe('owner')
    expect((await asOwner('get', '/admin/turfs')).body.turfs.map((turf) => turf.id)).toEqual([NOT_MINE])

    await asAdmin('delete', `/admin/turfs/${NOT_MINE}/owners/uid-sana`)
    expect(await roleOf(owner)).toBe('player')
    expect((await asOwner('get', '/admin/turfs')).status).toBe(403)
  })

  it("never changes an Admin's role when ownership is removed", async () => {
    await db.connection.collection('turfs').updateOne({ _id: MINE }, { $set: { ownerIds: ['uid-karim'] } })

    await asAdmin('delete', `/admin/turfs/${MINE}/owners/uid-karim`)

    expect(await roleOf(admin)).toBe('admin')
  })

  it('remove-admin leaves someone who still owns a Turf as an owner', async () => {
    await db.connection.collection('turfs').updateOne({ _id: MINE }, { $set: { ownerIds: ['uid-karim'] } })

    await removeAdmin(db.connection, admin.email)

    expect(await roleOf(admin)).toBe('owner')
  })
})

describe('an owner’s Bookings', () => {
  beforeEach(() => assign())

  it('sees only the Bookings on their own Turfs, with contact details', async () => {
    await book(MINE, 10)
    await book(NOT_MINE, 10)

    const response = await asOwner('get', `/admin/bookings?date=${TOMORROW}`)

    expect(response.status).toBe(200)
    expect(response.body.bookings.map((booking) => booking.turfId)).toEqual([MINE])
    expect(response.body.bookings[0]).toMatchObject({ phone: '01712345678', teamName: 'Port City Strikers' })
  })

  it("returns nothing when asking for another Turf's schedule", async () => {
    await book(NOT_MINE, 10)

    const response = await asOwner('get', `/admin/bookings?date=${TOMORROW}&turfId=${NOT_MINE}`)

    expect(response.body.bookings).toEqual([])
  })

  it('cancels a Booking on their Turf, past the Player cutoff, with a reason the Player is emailed', async () => {
    const { body } = await book()
    await vi.waitFor(() => expect(sender.sent).toHaveLength(1))
    clock = new Date('2026-12-11T09:00:00Z') // inside the Player's 6-hour cutoff

    const response = await asOwner('post', `/admin/bookings/${body.booking.id}/cancel`).send({ reason: REASON })

    expect(response.status).toBe(200)
    expect(response.body.booking).toMatchObject({ status: 'cancelled', cancelledBy: 'owner', cancellationReason: REASON })
    await vi.waitFor(() => expect(sender.sent).toHaveLength(2))
    expect(sender.sent[1].to).toBe('rahim@example.com')
    expect(sender.sent[1].text).toContain('Agrabad Arena has cancelled')
    expect(sender.sent[1].text).toContain(REASON)
  })

  it('needs a reason, and cannot cancel once the Booking has started', async () => {
    const { body } = await book()

    expect((await asOwner('post', `/admin/bookings/${body.booking.id}/cancel`).send({})).status).toBe(400)

    clock = new Date('2026-12-11T11:30:00Z')
    const late = await asOwner('post', `/admin/bookings/${body.booking.id}/cancel`).send({ reason: REASON })
    expect(late.status).toBe(403)
  })

  it("cannot cancel a Booking on another owner's Turf: it is not found", async () => {
    const { body } = await book(NOT_MINE, 10)

    const response = await asOwner('post', `/admin/bookings/${body.booking.id}/cancel`).send({ reason: REASON })

    expect(response.status).toBe(404)
    expect((await asPlayer('get', '/bookings/mine')).body.bookings[0].status).toBe('confirmed')
  })
})

describe('an owner’s Blocks', () => {
  beforeEach(() => assign())

  const block = (as, turfId, extra = {}) =>
    as('post', '/admin/blocks').send({ turfId, date: TOMORROW, startHour: 20, hours: 1, reason: 'Repairs', ...extra })

  it('adds and removes Blocks on their own Turf, and sees only their Turfs’ Blocks', async () => {
    const mine = await block(asOwner, MINE)
    await block(asAdmin, NOT_MINE)

    expect(mine.status).toBe(201)
    expect((await asOwner('get', `/admin/blocks?date=${TOMORROW}`)).body.blocks.map((b) => b.turfId)).toEqual([MINE])
    expect((await asOwner('delete', `/admin/blocks/${mine.body.block.id}`)).status).toBe(204)
  })

  it('cannot Block another Turf', async () => {
    const response = await block(asOwner, NOT_MINE)

    expect(response.status).toBe(400)
    expect(response.body.error.fields.turfId).toBeDefined()
  })

  it("can remove a Block an Admin made on their Turf, but not on another Turf", async () => {
    const byAdmin = await block(asAdmin, MINE)
    const elsewhere = await block(asAdmin, NOT_MINE, { startHour: 8 })

    expect((await asOwner('delete', `/admin/blocks/${byAdmin.body.block.id}`)).status).toBe(204)
    expect((await asOwner('delete', `/admin/blocks/${elsewhere.body.block.id}`)).status).toBe(404)
  })
})

describe('an owner’s Turfs', () => {
  beforeEach(() => assign())

  it('lists their Turfs including Deactivated ones, and edits and deactivates them', async () => {
    expect((await asOwner('patch', `/admin/turfs/${MINE}`).send({ dayRate: 1800 })).body.turf.dayRate).toBe(1800)
    expect((await asOwner('patch', `/admin/turfs/${MINE}`).send({ active: false })).body.turf.active).toBe(false)

    const listed = (await asOwner('get', '/admin/turfs')).body.turfs
    expect(listed).toHaveLength(1)
    expect(listed[0]).toMatchObject({ id: MINE, active: false })

    expect((await asOwner('patch', `/admin/turfs/${MINE}`).send({ active: true })).body.turf.active).toBe(true)
  })

  it("cannot edit another Turf, create a Turf, or change owners through an edit", async () => {
    expect((await asOwner('patch', `/admin/turfs/${NOT_MINE}`).send({ dayRate: 1 })).status).toBe(404)
    expect((await asOwner('post', '/admin/turfs').send({ name: 'New Turf' })).status).toBe(403)

    await asOwner('patch', `/admin/turfs/${MINE}`).send({ ownerIds: ['uid-rahim'] })
    expect((await asAdmin('get', `/admin/turfs/${MINE}/owners`)).body.owners).toHaveLength(1)
  })
})

describe('an owner’s totals', () => {
  beforeEach(() => assign())

  it('cover only their own Turfs', async () => {
    await book(MINE, 10)
    await book(NOT_MINE, 10)

    const response = await asOwner('get', `/admin/stats?from=${TOMORROW}&to=${TOMORROW}`)

    expect(response.body.turfs.map((row) => row.turfId)).toEqual([MINE])
    expect(response.body.total.bookings).toBe(1)
    const all = await asAdmin('get', `/admin/stats?from=${TOMORROW}&to=${TOMORROW}`)
    expect(all.body.total.bookings).toBe(2)
  })
})

describe('an owner and Reviews', () => {
  beforeEach(() => assign())

  async function review(turfId, userId) {
    await db.connection.collection('reviews').insertOne({
      turfId, userId, rating: 1, text: 'Rude', hidden: true, createdAt: NOW, updatedAt: NOW,
    })
    return (await db.connection.collection('reviews').findOne({ turfId }))._id.toString()
  }

  it('reads the Reviews of their Turfs, hidden ones too, and not other Turfs’', async () => {
    const mine = await review(MINE, 'uid-rahim')
    await review(NOT_MINE, 'uid-rahim')

    const response = await asOwner('get', '/admin/reviews')

    expect(response.body.reviews.map((r) => r.id)).toEqual([mine])
    expect(response.body.reviews[0].hidden).toBe(true)
  })

  it('cannot hide or unhide a Review', async () => {
    const id = await review(MINE, 'uid-rahim')

    expect((await asOwner('post', `/admin/reviews/${id}/unhide`)).status).toBe(403)
    expect((await asOwner('post', `/admin/reviews/${id}/hide`)).status).toBe(403)
  })
})

describe('everyone else', () => {
  it('keeps Players out of the dashboard', async () => {
    expect((await asPlayer('get', '/admin/turfs')).status).toBe(403)
  })

  it('gives an owner with no Turf an empty dashboard rather than everything', async () => {
    await db.connection.collection('users').updateOne({ uid: 'uid-sana' }, { $set: { role: 'owner' } })
    await book(MINE, 10)

    expect((await asOwner('get', '/admin/turfs')).body.turfs).toEqual([])
    expect((await asOwner('get', `/admin/bookings?date=${TOMORROW}`)).body.bookings).toEqual([])
  })

  it('still lets an owner book as a Player', async () => {
    await assign()
    const response = await asOwner('post', '/bookings').send({
      turfId: NOT_MINE, sport: 'Cricket', date: TOMORROW, startHour: 8, hours: 1,
      name: owner.name, phone: '01712345678', teamName: 'Owners XI', players: 8,
    })

    expect(response.status).toBe(201)
  })
})
