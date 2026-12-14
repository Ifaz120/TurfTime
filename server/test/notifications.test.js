import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, createRecordingSender, JOBS_SECRET, players, startDatabase } from './harness.js'

// Rahim's Booking: 11 Dec, 5 PM to 7 PM Chattogram (11:00 to 13:00 UTC), made 10 Dec 14:20 Chattogram.
const TOMORROW = '2026-12-11'
const BOOKED_AT = new Date('2026-12-10T08:20:00Z')
const REASON = 'Floodlights are being repaired.'
const admin = players.karim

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
  clock = BOOKED_AT
  sender = createRecordingSender()
  app = buildApp(db.connection, { now: () => clock, emailSender: sender })
  await request(app).get('/api/me').set(authHeader(admin))
  await makeAdmin(db.connection, admin.email)
})

function book(player = players.rahim, overrides = {}) {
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

// Email is sent after the response, so wait for it to arrive
const emailsSent = (count) => vi.waitFor(() => expect(sender.sent).toHaveLength(count))
const runReminders = (secret = JOBS_SECRET) =>
  request(app).post('/api/jobs/send-reminders').set('Authorization', `Bearer ${secret}`)

describe('booking emails', () => {
  it('sends one confirmation to the account email with the details and the cancellation deadline', async () => {
    await book()
    await emailsSent(1)

    const [email] = sender.sent
    expect(email.to).toBe('rahim@example.com')
    expect(email.subject).toMatch(/confirmed/i)
    for (const part of ['Agrabad Arena', 'Fri 11 Dec', '5:00 PM – 7:00 PM', '৳', 'Fri 11 Dec, 11:00 AM', 'Payment is made at the Turf']) {
      expect(email.text).toContain(part)
    }
    expect(email.html).toContain('Agrabad Arena')
  })

  it('writes the price the server worked out, in Taka', async () => {
    const { body } = await book()
    await emailsSent(1)

    expect(sender.sent[0].text).toContain(`৳${body.booking.totalPrice.toLocaleString('en-IN')}`)
  })

  it('emails a Player who cancels', async () => {
    const { body } = await book()
    await emailsSent(1)

    await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(authHeader(players.rahim))
    await emailsSent(2)

    expect(sender.sent[1].to).toBe('rahim@example.com')
    expect(sender.sent[1].subject).toMatch(/cancelled/i)
    expect(sender.sent[1].text).not.toContain('Reason')
  })

  it('tells a Player that TurfTime cancelled, with the reason', async () => {
    const { body } = await book()
    await emailsSent(1)

    await request(app)
      .post(`/api/admin/bookings/${body.booking.id}/cancel`)
      .set(authHeader(admin))
      .send({ reason: REASON })
    await emailsSent(2)

    expect(sender.sent[1].to).toBe('rahim@example.com')
    expect(sender.sent[1].text).toContain('TurfTime has cancelled')
    expect(sender.sent[1].text).toContain(REASON)
  })

  it('still books and cancels when the email cannot be sent', async () => {
    sender = createRecordingSender({ failWith: new Error('SMTP down') })
    app = buildApp(db.connection, { now: () => clock, emailSender: sender })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    const booked = await book()
    expect(booked.status).toBe(201)
    const cancelled = await request(app).post(`/api/bookings/${booked.body.booking.id}/cancel`).set(authHeader(players.rahim))
    expect(cancelled.status).toBe(200)

    // Failures are logged with the Booking id
    await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2))
    expect(log.mock.calls[0][0]).toContain(booked.body.booking.id)
    log.mockRestore()
  })

  it('sends nothing when the Booking has no account email', async () => {
    const { body } = await book()
    await emailsSent(1)
    await db.connection.collection('bookings').updateOne({}, { $set: { userEmail: '' } })

    await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(authHeader(players.rahim))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(sender.sent).toHaveLength(1)
  })
})

describe('POST /api/jobs/send-reminders', () => {
  it.each([
    ['no secret', {}],
    ['a wrong secret', { Authorization: 'Bearer nope' }],
    ['a Firebase token instead', authHeader(players.rahim)],
  ])('returns 401 with %s', async (_label, headers) => {
    const response = await request(app).post('/api/jobs/send-reminders').set(headers)
    expect(response.status).toBe(401)
  })

  it('is switched off when the server has no secret', async () => {
    app = buildApp(db.connection, { now: () => clock, emailSender: sender, jobsSecret: '' })
    const response = await request(app).post('/api/jobs/send-reminders').set('Authorization', 'Bearer ')
    expect(response.status).toBe(401)
  })

  it('sends a Reminder to Bookings starting within 2 hours, and only once', async () => {
    await book()
    await emailsSent(1)

    clock = new Date('2026-12-11T09:30:00Z') // 1.5 hours before Start
    const first = await runReminders()
    const second = await runReminders()

    expect(first.body).toMatchObject({ sent: 1 })
    expect(second.body).toMatchObject({ sent: 0 })
    expect(sender.sent).toHaveLength(2)
    expect(sender.sent[1].to).toBe('rahim@example.com')
    expect(sender.sent[1].subject).toMatch(/reminder/i)
    expect(sender.sent[1].text).toContain('Agrabad Arena')
  })

  it('sends each Reminder once even when two runs overlap', async () => {
    await book()
    await emailsSent(1)

    clock = new Date('2026-12-11T10:00:00Z')
    const runs = await Promise.all([runReminders(), runReminders()])

    expect(runs.reduce((total, run) => total + run.body.sent, 0)).toBe(1)
    expect(sender.sent).toHaveLength(2)
  })

  it('sends nothing for a Start more than 2 hours away', async () => {
    await book()
    clock = new Date('2026-12-11T08:30:00Z') // 2.5 hours before Start

    expect((await runReminders()).body).toMatchObject({ sent: 0 })
  })

  it('sends nothing for a Booking that has started', async () => {
    await book()
    clock = new Date('2026-12-11T11:30:00Z')

    expect((await runReminders()).body).toMatchObject({ sent: 0 })
  })

  it('sends nothing for a cancelled Booking', async () => {
    const { body } = await book()
    await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(authHeader(players.rahim))
    await emailsSent(2)

    clock = new Date('2026-12-11T09:30:00Z')
    expect((await runReminders()).body).toMatchObject({ sent: 0 })
  })

  it('sends nothing for a Booking made less than 2 hours before Start', async () => {
    clock = new Date('2026-12-11T09:30:00Z')
    await book(players.rahim, { startHour: 17 }) // made 1.5 hours before Start
    await emailsSent(1)

    expect((await runReminders()).body).toMatchObject({ sent: 0 })
  })

  it('finds a Booking just after midnight when the job runs before it', async () => {
    clock = new Date('2026-12-10T08:20:00Z')
    await book(players.rahim, { date: '2026-12-11', startHour: 6, hours: 1 }) // 6 AM = 00:00 UTC
    await emailsSent(1)

    clock = new Date('2026-12-10T22:30:00Z') // 4:30 AM Chattogram on the 11th: 1.5 hours before
    expect((await runReminders()).body).toMatchObject({ sent: 1 })
  })
})
