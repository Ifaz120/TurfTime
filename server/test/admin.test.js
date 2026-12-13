import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAdmin, removeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, players, startDatabase } from './harness.js'

let db
let app

beforeAll(async () => {
  db = await startDatabase()
  app = buildApp(db.connection)
})

afterAll(() => db.stop())

beforeEach(() => db.reset())

describe('GET /api/me', () => {
  it("returns the caller's uid, email, name and role", async () => {
    const response = await request(app).get('/api/me').set(authHeader(players.rahim))

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      user: { uid: 'uid-rahim', email: 'rahim@example.com', name: 'Rahim Uddin', phone: '', role: 'player' },
    })
  })

  it('returns 401 signed out', async () => {
    const response = await request(app).get('/api/me')
    expect(response.status).toBe(401)
  })
})

async function roleOf(player) {
  const response = await request(app).get('/api/me').set(authHeader(player))
  return response.body.user.role
}

describe('make-admin and remove-admin', () => {
  it('make Admin and take it away again, by email', async () => {
    await roleOf(players.rahim) // signs in once, creating the user document

    await makeAdmin(db.connection, 'rahim@example.com')
    expect(await roleOf(players.rahim)).toBe('admin')

    await removeAdmin(db.connection, 'rahim@example.com')
    expect(await roleOf(players.rahim)).toBe('player')
  })

  it('match the email whatever its case or surrounding spaces', async () => {
    await roleOf(players.rahim)
    await makeAdmin(db.connection, '  Rahim@Example.com ')
    expect(await roleOf(players.rahim)).toBe('admin')
  })

  it('fail clearly for someone who has never signed in', async () => {
    await expect(makeAdmin(db.connection, 'nobody@example.com')).rejects.toThrow(
      'No one with the email nobody@example.com has signed in to TurfTime yet. Ask them to sign in once first.',
    )
    await expect(removeAdmin(db.connection, 'nobody@example.com')).rejects.toThrow(/sign in once first/)
  })
})

// No Admin endpoints exist yet (#12 onwards add them), so this checks the gate itself:
// an Admin gets through to the ordinary 404, everyone else is stopped before it.
describe('the /api/admin gate', () => {
  const ADMIN_PATH = '/api/admin/anything'

  it('returns 401 signed out', async () => {
    const response = await request(app).get(ADMIN_PATH)
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('returns 403 NOT_ADMIN for a Player', async () => {
    const response = await request(app).get(ADMIN_PATH).set(authHeader(players.rahim))
    expect(response.status).toBe(403)
    expect(response.body.error).toEqual({ code: 'NOT_ADMIN_OR_OWNER', message: 'Only TurfTime Admins or Turf owners can do this.' })
  })

  it('lets an Admin through', async () => {
    await roleOf(players.rahim)
    await makeAdmin(db.connection, 'rahim@example.com')

    const response = await request(app).get(ADMIN_PATH).set(authHeader(players.rahim))
    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
  })

  it('shuts out a removed Admin on their very next request', async () => {
    await roleOf(players.rahim)
    await makeAdmin(db.connection, 'rahim@example.com')
    expect((await request(app).get(ADMIN_PATH).set(authHeader(players.rahim))).status).toBe(404)

    await removeAdmin(db.connection, 'rahim@example.com')

    const response = await request(app).get(ADMIN_PATH).set(authHeader(players.rahim))
    expect(response.status).toBe(403)
  })
})

describe('an Admin', () => {
  it('can still book as a Player', async () => {
    await roleOf(players.rahim)
    await makeAdmin(db.connection, 'rahim@example.com')
    await seedTurfs(db.connection)

    const response = await request(app)
      .post('/api/bookings')
      .set(authHeader(players.rahim))
      .send({
        turfId: 'agrabad-arena',
        sport: 'Football',
        date: '2026-12-11',
        startHour: 17,
        hours: 1,
        name: 'Rahim Uddin',
        phone: '01712345678',
        teamName: 'Port City Strikers',
        players: 10,
      })
    expect(response.status).toBe(201)
  })
})
