import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createFakeGateway } from '../src/gateway.js'
import { makeAdmin } from '../src/roles.js'
import { seedTurfs } from '../src/seedTurfs.js'
import { authHeader, buildApp, createRecordingSender, players, startDatabase } from './harness.js'

const TOMORROW = '2026-12-11'
const BOOKED_AT = new Date('2026-12-10T08:20:00Z')
const admin = players.karim

const PAYMENT_URLS = { api: 'http://api.test', client: 'http://site.test' }

let db
let app
let clock
let emails
let gateway

beforeAll(async () => {
  db = await startDatabase()
})

afterAll(() => db.stop())

beforeEach(async () => {
  await db.reset()
  await seedTurfs(db.connection)
  clock = BOOKED_AT
  emails = createRecordingSender()
  gateway = createFakeGateway({ apiUrl: PAYMENT_URLS.api })
  app = buildApp(db.connection, { now: () => clock, gateway, paymentUrls: PAYMENT_URLS, emailSender: emails })
  await request(app).get('/api/me').set(authHeader(admin))
  await makeAdmin(db.connection, admin.email)
})

const details = (overrides = {}) => ({
  turfId: 'agrabad-arena',
  sport: 'Football',
  date: TOMORROW,
  startHour: 17,
  hours: 2,
  name: 'Rahim Uddin',
  phone: '01712345678',
  teamName: 'Port City Strikers',
  players: 10,
  ...overrides,
})

const bookOnline = (overrides, as = players.rahim, appUnderTest = app) =>
  request(appUnderTest).post('/api/bookings').set(authHeader(as)).send(details({ payment: 'online', ...overrides }))

const tranIdOf = (paymentUrl) => new URL(paymentUrl).searchParams.get('tran_id')
const pay = (tranId, valId = `fake-${tranId}`) =>
  request(app).post('/api/payments/success').type('form').send({ tran_id: tranId, val_id: valId, status: 'VALID' })
const settle = (path, tranId) => request(app).post(`/api/payments/${path}`).type('form').send({ tran_id: tranId })
const availability = () => request(app).get(`/api/turfs/agrabad-arena/availability?date=${TOMORROW}`)
const mine = async () => (await request(app).get('/api/bookings/mine').set(authHeader(players.rahim))).body.bookings

async function startPayment(overrides) {
  const response = await bookOnline(overrides)
  expect(response.status).toBe(201)
  return { booking: response.body.booking, tranId: tranIdOf(response.body.paymentUrl) }
}

describe('Pay now: starting a payment', () => {
  it('creates a Pending Booking that holds its hours and sends the Player to the gateway', async () => {
    const { booking, tranId } = await startPayment()

    expect(booking).toMatchObject({ status: 'pending', paymentMethod: 'online', paymentStatus: 'unpaid' })
    expect(new Date(booking.holdExpiresAt).getTime()).toBe(BOOKED_AT.getTime() + 10 * 60_000)
    expect(booking).not.toHaveProperty('tranId') // gateway ids never reach the client
    expect(tranId).toMatch(/^TT[0-9a-f]{24}$/)
    expect((await availability()).body.bookedHours).toEqual([17, 18])
    expect(emails.sent).toHaveLength(0) // not confirmed yet
  })

  it('rejects the hours for anyone else while they are held', async () => {
    await startPayment()
    const second = await request(app).post('/api/bookings').set(authHeader(players.sana)).send(details())
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('SLOT_TAKEN')
  })

  it('is refused when online payment is off', async () => {
    const off = buildApp(db.connection, { now: () => clock })
    const response = await bookOnline({}, players.rahim, off)
    expect(response.status).toBe(503)
    expect(response.body.error.code).toBe('PAYMENTS_UNAVAILABLE')
  })

  it('frees the hours and reports an error if the gateway cannot start a session', async () => {
    const broken = { createSession: async () => { throw new Error('down') } }
    const failing = buildApp(db.connection, { now: () => clock, gateway: broken, paymentUrls: PAYMENT_URLS })
    const response = await bookOnline({}, players.rahim, failing)
    expect(response.status).toBe(502)
    expect(response.body.error.code).toBe('PAYMENT_GATEWAY_ERROR')
    expect((await availability()).body.bookedHours).toEqual([])
  })

  it('rejects an unknown payment choice', async () => {
    const response = await bookOnline({ payment: 'cash' })
    expect(response.status).toBe(400)
  })

  it('still books Pay at the Turf by default', async () => {
    const response = await request(app).post('/api/bookings').set(authHeader(players.rahim)).send(details())
    expect(response.body.booking).toMatchObject({ status: 'confirmed', paymentMethod: 'venue', paymentStatus: 'unpaid' })
  })
})

describe('Pay now: a payment the gateway vouches for', () => {
  it('confirms the Booking, emails once, and redirects to the result page', async () => {
    const { booking, tranId } = await startPayment()
    const response = await pay(tranId)

    expect(response.status).toBe(303)
    expect(response.headers.location).toBe(`http://site.test/payment/result?booking=${booking.id}`)
    const [saved] = await mine()
    expect(saved).toMatchObject({ status: 'confirmed', paymentStatus: 'paid', paidAmount: booking.totalPrice })
    expect(saved).not.toHaveProperty('holdExpiresAt')
    expect(emails.sent).toHaveLength(1)
    expect(emails.sent[0].text).toContain('Paid online')
  })

  it('is safe to repeat: the IPN after the redirect changes nothing and sends nothing', async () => {
    const { tranId } = await startPayment()
    await pay(tranId)
    const ipn = await request(app).post('/api/payments/ipn').type('form').send({ tran_id: tranId, val_id: `fake-${tranId}` })
    expect(ipn.status).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect((await mine())[0].paymentStatus).toBe('paid')
    expect(emails.sent).toHaveLength(1)
  })

  it('frees an unpaid hold in the scheduled job, and sends no Reminder for a Booking never confirmed', async () => {
    await startPayment({ date: '2026-12-10', startHour: 17, hours: 1 })
    clock = new Date('2026-12-10T10:30:00Z') // 4:30 PM Chattogram: an hour before Start, hold long expired
    const jobs = await request(app).post('/api/jobs/send-reminders').set('Authorization', 'Bearer test-jobs-secret')
    expect(jobs.body).toEqual({ sent: 0, released: 1 })
  })
})

describe('Pay now: a payment we do not believe', () => {
  it('ignores a val_id the gateway does not know, leaving the Booking Pending', async () => {
    const { booking, tranId } = await startPayment()
    await pay(tranId, 'forged-val-id')
    const [saved] = await mine()
    expect(saved).toMatchObject({ id: booking.id, status: 'pending', paymentStatus: 'unpaid' })
  })

  it('ignores a payment for the wrong amount', async () => {
    const { tranId } = await startPayment()
    const wrong = { ...gateway, validate: async () => ({ valid: true, tranId, amount: 1, currency: 'BDT', riskLevel: 0 }) }
    const other = buildApp(db.connection, { now: () => clock, gateway: wrong, paymentUrls: PAYMENT_URLS })
    await request(other).post('/api/payments/success').type('form').send({ tran_id: tranId, val_id: 'x' })
    expect((await mine())[0].status).toBe('pending')
  })

  it('ignores a payment validated for a different transaction or currency', async () => {
    const { tranId } = await startPayment()
    for (const reply of [{ tranId: 'TTother', currency: 'BDT' }, { tranId, currency: 'USD' }]) {
      const odd = {
        validate: async () => ({ valid: true, amount: (await mine())[0].totalPrice, riskLevel: 0, ...reply }),
      }
      const other = buildApp(db.connection, { now: () => clock, gateway: odd, paymentUrls: PAYMENT_URLS })
      await request(other).post('/api/payments/success').type('form').send({ tran_id: tranId, val_id: 'x' })
      expect((await mine())[0].status).toBe('pending')
    }
  })

  it('leaves the Booking for a retry when the gateway cannot be asked', async () => {
    const { tranId } = await startPayment()
    const down = { validate: async () => { throw new Error('timeout') } }
    const other = buildApp(db.connection, { now: () => clock, gateway: down, paymentUrls: PAYMENT_URLS })
    const response = await request(other).post('/api/payments/success').type('form').send({ tran_id: tranId, val_id: 'x' })
    expect(response.status).toBe(303)
    expect((await mine())[0].status).toBe('pending')
  })

  it('does not confirm a risky payment: it becomes Refund due', async () => {
    const { tranId } = await startPayment()
    const risky = {
      validate: async () => ({ valid: true, tranId, amount: (await mine())[0].totalPrice, currency: 'BDT', riskLevel: 1 }),
    }
    const other = buildApp(db.connection, { now: () => clock, gateway: risky, paymentUrls: PAYMENT_URLS })
    await request(other).post('/api/payments/success').type('form').send({ tran_id: tranId, val_id: 'x' })
    expect((await mine())[0]).toMatchObject({ status: 'cancelled', paymentStatus: 'refund_due' })
    expect((await availability()).body.bookedHours).toEqual([])
  })

  it('redirects to the result page even for an unknown transaction', async () => {
    const response = await pay('TTnothing')
    expect(response.headers.location).toBe('http://site.test/payment/result')
  })
})

describe('Pay now: failing, cancelling and timing out', () => {
  it.each(['fail', 'cancel'])('frees the hours at once on %s', async (path) => {
    const { tranId } = await startPayment()
    await settle(path, tranId)
    expect((await mine())[0]).toMatchObject({ status: 'cancelled', cancelledBy: 'system', paymentStatus: 'unpaid' })
    expect((await availability()).body.bookedHours).toEqual([])
    expect(emails.sent).toHaveLength(0)
  })

  it('frees the hours when the 10-minute hold runs out, on the next availability read', async () => {
    await startPayment()
    clock = new Date(BOOKED_AT.getTime() + 11 * 60_000)
    expect((await availability()).body.bookedHours).toEqual([])
    expect((await mine())[0]).toMatchObject({ status: 'cancelled', cancelledBy: 'system' })
  })

  it('keeps the hours until the hold runs out', async () => {
    await startPayment()
    clock = new Date(BOOKED_AT.getTime() + 9 * 60_000)
    expect((await availability()).body.bookedHours).toEqual([17, 18])
  })

  it('does not confirm a payment that arrives after the hold: Refund due, with an email', async () => {
    const { tranId } = await startPayment()
    clock = new Date(BOOKED_AT.getTime() + 11 * 60_000)
    await pay(tranId)
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect((await mine())[0]).toMatchObject({ status: 'cancelled', paymentStatus: 'refund_due' })
    expect((await availability()).body.bookedHours).toEqual([])
    expect(emails.sent).toHaveLength(1)
    expect(emails.sent[0].subject).toContain('Payment received, but no Booking')
  })

  it('does not confirm a payment for a Booking the Player already dropped', async () => {
    const { booking, tranId } = await startPayment()
    const drop = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(authHeader(players.rahim))
    expect(drop.status).toBe(200)
    await pay(tranId)
    expect((await mine())[0]).toMatchObject({ status: 'cancelled', paymentStatus: 'refund_due' })
  })

  it('lets a Player drop an unpaid Booking even inside the cancellation cutoff, without an email', async () => {
    const { booking } = await startPayment({ date: '2026-12-10', startHour: 20, hours: 1 })
    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(authHeader(players.rahim))
    expect(response.status).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(emails.sent).toHaveLength(0)
  })

  it('does not let an Admin cancel a Booking that is awaiting payment', async () => {
    const { booking } = await startPayment()
    const response = await request(app)
      .post(`/api/admin/bookings/${booking.id}/cancel`)
      .set(authHeader(admin))
      .send({ reason: 'Maintenance.' })
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('AWAITING_PAYMENT')
  })

  it('shows an awaiting-payment Booking on the Admin schedule', async () => {
    await startPayment()
    const response = await request(app).get(`/api/admin/bookings?date=${TOMORROW}`).set(authHeader(admin))
    expect(response.body.bookings[0]).toMatchObject({ status: 'pending', paymentMethod: 'online' })
  })
})

describe('Pay now: refunds', () => {
  async function paidBooking() {
    const { booking, tranId } = await startPayment()
    await pay(tranId)
    await new Promise((resolve) => setTimeout(resolve, 50))
    emails.sent.length = 0
    return booking
  }

  it('marks a paid Booking Refund due when the Player cancels, and says so in the email', async () => {
    const booking = await paidBooking()
    const response = await request(app).post(`/api/bookings/${booking.id}/cancel`).set(authHeader(players.rahim))
    expect(response.body.booking).toMatchObject({ status: 'cancelled', paymentStatus: 'refund_due' })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(emails.sent[0].text).toContain('refund is due')
  })

  it('marks a paid Booking Refund due when an Admin cancels it', async () => {
    const booking = await paidBooking()
    const response = await request(app)
      .post(`/api/admin/bookings/${booking.id}/cancel`)
      .set(authHeader(admin))
      .send({ reason: 'Floodlights are being repaired.' })
    expect(response.body.booking.paymentStatus).toBe('refund_due')
  })

  it('lists Refunds due for an Admin and lets only an Admin mark one refunded', async () => {
    const booking = await paidBooking()
    await request(app).post(`/api/bookings/${booking.id}/cancel`).set(authHeader(players.rahim))

    const list = await request(app).get('/api/admin/bookings/refunds').set(authHeader(admin))
    expect(list.body.bookings.map((b) => b.id)).toEqual([booking.id])

    const asPlayer = await request(app).post(`/api/admin/bookings/${booking.id}/refunded`).set(authHeader(players.rahim))
    expect(asPlayer.status).toBe(403)

    const done = await request(app).post(`/api/admin/bookings/${booking.id}/refunded`).set(authHeader(admin))
    expect(done.body.booking).toMatchObject({ paymentStatus: 'refunded' })
    const again = await request(app).post(`/api/admin/bookings/${booking.id}/refunded`).set(authHeader(admin))
    expect(again.status).toBe(409)
    expect((await request(app).get('/api/admin/bookings/refunds').set(authHeader(admin))).body.bookings).toEqual([])
  })

  it('reports a missing Booking when marking refunded', async () => {
    const response = await request(app).post('/api/admin/bookings/not-an-id/refunded').set(authHeader(admin))
    expect(response.status).toBe(404)
  })

  it('adds paid Bookings to the Paid online total, and not Pay at the Turf ones', async () => {
    await paidBooking()
    await request(app).post('/api/bookings').set(authHeader(players.sana)).send(details({ startHour: 10, hours: 1 }))
    const stats = await request(app).get(`/api/admin/stats?from=${TOMORROW}&to=${TOMORROW}`).set(authHeader(admin))
    const paid = (await mine())[0].totalPrice
    expect(stats.body.total.paidOnline).toBe(paid)
    expect(stats.body.total.expectedRevenue).toBeGreaterThan(paid)
  })

  it('does not count a Pending Booking in the totals', async () => {
    await startPayment()
    const stats = await request(app).get(`/api/admin/stats?from=${TOMORROW}&to=${TOMORROW}`).set(authHeader(admin))
    expect(stats.body.total).toMatchObject({ bookings: 0, paidOnline: 0 })
  })
})

describe('GET /api/bookings/:id and /api/payments/config', () => {
  it('returns the caller\'s own Booking only', async () => {
    const { booking } = await startPayment()
    const own = await request(app).get(`/api/bookings/${booking.id}`).set(authHeader(players.rahim))
    expect(own.body.booking.id).toBe(booking.id)
    const other = await request(app).get(`/api/bookings/${booking.id}`).set(authHeader(players.sana))
    expect(other.status).toBe(404)
    expect((await request(app).get('/api/bookings/nonsense').set(authHeader(players.rahim))).status).toBe(404)
  })

  it('says whether online payment is on', async () => {
    expect((await request(app).get('/api/payments/config')).body).toEqual({ online: true })
    const off = buildApp(db.connection, { now: () => clock })
    expect((await request(off).get('/api/payments/config')).body).toEqual({ online: false })
  })

  it('serves the fake gateway page only with the fake gateway', async () => {
    const { tranId } = await startPayment()
    expect((await request(app).get(`/api/payments/fake?tran_id=${tranId}`)).status).toBe(200)
    const off = buildApp(db.connection, { now: () => clock })
    expect((await request(off).get(`/api/payments/fake?tran_id=${tranId}`)).status).toBe(404)
  })
})
