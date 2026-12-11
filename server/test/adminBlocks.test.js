import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

// The clock starts at 2026-12-10 14:20 in Chattogram
const TODAY = '2026-12-10'
const TOMORROW = '2026-12-11'
const NOW = new Date('2026-12-10T08:20:00Z')
const REASON = 'Pitch resurfacing'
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
  clock = NOW
  await request(app).get('/api/me').set(authHeader(admin)) // signs in once
  await makeAdmin(db.connection, admin.email)
})

function addBlock(body, as = admin) {
  return request(app)
    .post('/api/admin/blocks')
    .set(authHeader(as))
    .send({ turfId: 'agrabad-arena', date: TOMORROW, reason: REASON, ...body })
}

function book({ startHour, hours, date = TOMORROW }, player = players.rahim) {
  return request(app)
    .post('/api/bookings')
    .set(authHeader(player))
    .send({
      turfId: 'agrabad-arena',
      sport: 'Football',
      date,
      startHour,
      hours,
      name: player.name,
      phone: '01712345678',
      teamName: 'Port City Strikers',
      players: 10,
    })
}

async function adminBlocks(date = TOMORROW) {
  const response = await request(app).get(`/api/admin/blocks?date=${date}`).set(authHeader(admin))
  expect(response.status).toBe(200)
  return response.body.blocks
}

async function availability(date = TOMORROW) {
  const response = await request(app).get(`/api/turfs/agrabad-arena/availability?date=${date}`)
  expect(response.status).toBe(200)
  return response.body
}

describe('POST /api/admin/blocks', () => {
  it('Blocks a range of hours, which Players see as unavailable with no reason or ids', async () => {
    const response = await addBlock({ startHour: 17, hours: 2, reason: `  ${REASON}  ` })

    expect(response.status).toBe(201)
    expect(response.body.block).toMatchObject({
      turfId: 'agrabad-arena',
      date: TOMORROW,
      startHour: 17,
      hours: 2,
      reason: REASON,
      createdBy: admin.uid,
    })
    expect(response.body.block.id).toEqual(expect.any(String))
    expect(await availability()).toEqual({
      turfId: 'agrabad-arena',
      date: TOMORROW,
      bookedHours: [],
      unavailableHours: [17, 18],
    })
  })

  it('Blocks a whole day, from opening to midnight', async () => {
    const response = await addBlock({ wholeDay: true })

    expect(response.status).toBe(201)
    expect(response.body.block).toMatchObject({ startHour: 6, hours: 18 })
    expect((await availability()).unavailableHours).toEqual(Array.from({ length: 18 }, (_, i) => 6 + i))
  })

  it('Blocks the rest of today for a whole day, from the next hour', async () => {
    const response = await addBlock({ date: TODAY, wholeDay: true })

    expect(response.status).toBe(201)
    expect(response.body.block).toMatchObject({ startHour: 15, hours: 9 })
  })

  it('refuses a Block over booked hours with 409 SLOTS_TAKEN, naming them, and saves none of it', async () => {
    expect((await book({ startHour: 17, hours: 1 })).status).toBe(201)
    expect((await book({ startHour: 20, hours: 1 })).status).toBe(201)

    const response = await addBlock({ startHour: 16, hours: 6 })

    expect(response.status).toBe(409)
    expect(response.body.error).toMatchObject({ code: 'SLOTS_TAKEN', hours: [17, 20] })
    expect(response.body.error.message).toBe(
      'Already booked: 5:00 PM – 6:00 PM, 8:00 PM – 9:00 PM. Cancel those Bookings first, or Block other hours.',
    )
    expect(await availability()).toMatchObject({ bookedHours: [17, 20], unavailableHours: [] })
  })

  it('names Blocked hours when a Block overlaps another Block', async () => {
    expect((await addBlock({ startHour: 18, hours: 1 })).status).toBe(201)

    const response = await addBlock({ startHour: 17, hours: 2 })

    expect(response.status).toBe(409)
    expect(response.body.error).toMatchObject({ code: 'SLOTS_TAKEN', hours: [18] })
    expect(response.body.error.message).toBe('Already Blocked: 6:00 PM – 7:00 PM.')
  })

  it.each([
    ['a past hour', { date: TODAY, startHour: 13, hours: 2 }, 'slot', '1:00 PM – 2:00 PM has already started.'],
    ['the hour in progress', { date: TODAY, startHour: 14, hours: 1 }, 'slot', '2:00 PM – 3:00 PM has already started.'],
    ['a past date', { date: '2026-12-09', wholeDay: true }, 'slot', 'Pick a date from today onward.'],
    ['no reason', { startHour: 17, hours: 1, reason: ' ' }, 'reason', 'Give a reason for the Block.'],
    ['an unknown Turf', { turfId: 'no-such-turf', startHour: 17, hours: 1 }, 'turfId', 'Pick a Turf.'],
    ['no hours', { startHour: 17 }, 'slot', 'Block at least 1 whole hour.'],
  ])('refuses %s with 400 INVALID_BLOCK and saves nothing', async (_label, body, field, message) => {
    const response = await addBlock(body)

    expect(response.status).toBe(400)
    expect(response.body.error).toMatchObject({ code: 'INVALID_BLOCK', fields: { [field]: message } })
    expect(await adminBlocks(body.date ?? TOMORROW)).toEqual([])
  })

  it('Blocks any date ahead, past the 7-day booking window', async () => {
    expect((await addBlock({ date: '2027-01-20', startHour: 9, hours: 3 })).status).toBe(201)
  })

  it('returns 403 for a Player', async () => {
    const response = await addBlock({ startHour: 17, hours: 1 }, players.rahim)
    expect(response.status).toBe(403)
  })
})

describe('GET /api/admin/blocks', () => {
  it("lists a day's Blocks with their reasons, optionally for one Turf", async () => {
    await addBlock({ startHour: 20, hours: 2, reason: 'Floodlight repair' })
    await addBlock({ turfId: 'halishahar-sports-hub', startHour: 9, hours: 1 })
    await addBlock({ date: '2026-12-12', startHour: 9, hours: 1 })

    const all = await adminBlocks()
    expect(all.map((block) => [block.turfId, block.startHour, block.reason])).toEqual([
      ['agrabad-arena', 20, 'Floodlight repair'],
      ['halishahar-sports-hub', 9, REASON],
    ])

    const response = await request(app)
      .get(`/api/admin/blocks?date=${TOMORROW}&turfId=halishahar-sports-hub`)
      .set(authHeader(admin))
    expect(response.body.blocks.map((block) => block.turfId)).toEqual(['halishahar-sports-hub'])
  })

  it('returns 400 without a real date', async () => {
    const response = await request(app).get('/api/admin/blocks?date=nope').set(authHeader(admin))
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_DATE')
  })
})

describe('Booking a Blocked hour', () => {
  it('is refused with 409, saying the time is not available, and saves nothing', async () => {
    await addBlock({ startHour: 18, hours: 1 })

    const response = await book({ startHour: 17, hours: 2 })

    expect(response.status).toBe(409)
    expect(response.body.error).toEqual({
      code: 'SLOT_TAKEN',
      message: 'That time is unavailable. Please pick another slot.',
    })
    expect(await availability()).toMatchObject({ bookedHours: [], unavailableHours: [18] })
  })

  it('still says someone booked it when a Booking holds the hour', async () => {
    await book({ startHour: 17, hours: 1 })

    const response = await book({ startHour: 17, hours: 1 }, players.karim)

    expect(response.body.error.message).toBe('Someone just booked that time. Please pick another slot.')
  })
})

describe('DELETE /api/admin/blocks/:id', () => {
  function removeBlock(id, as = admin) {
    return request(app).delete(`/api/admin/blocks/${id}`).set(authHeader(as))
  }

  async function blockTodayAt(startHour, hours) {
    const response = await addBlock({ date: TODAY, startHour, hours })
    expect(response.status).toBe(201)
    return response.body.block
  }

  it('removes a Block before it starts and frees its hours', async () => {
    const block = await blockTodayAt(15, 2)
    clock = new Date('2026-12-10T08:59:59Z') // 2:59:59 PM

    const response = await removeBlock(block.id)

    expect(response.status).toBe(204)
    expect(await adminBlocks(TODAY)).toEqual([])
    expect(await availability(TODAY)).toMatchObject({ unavailableHours: [] })
    expect((await book({ date: TODAY, startHour: 15, hours: 1 })).status).toBe(201)
  })

  it('returns 403 BLOCK_STARTED once its first hour has begun, and keeps it', async () => {
    const block = await blockTodayAt(15, 2)
    clock = new Date('2026-12-10T09:00:00Z') // 3 PM

    const response = await removeBlock(block.id)

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('BLOCK_STARTED')
    expect(await availability(TODAY)).toMatchObject({ unavailableHours: [15, 16] })
  })

  it.each([['unknown', '64b7f0c2a1b2c3d4e5f60718'], ['malformed', 'nope']])(
    'returns 404 for an %s id',
    async (_label, id) => {
      expect((await removeBlock(id)).status).toBe(404)
    },
  )

  it('returns 403 for a Player', async () => {
    const block = await blockTodayAt(15, 2)
    expect((await removeBlock(block.id, players.rahim)).status).toBe(403)
    expect(await adminBlocks(TODAY)).toHaveLength(1)
  })
})
