import cors from 'cors'
import express from 'express'
import { errorHandler, notFound } from './errors.js'
import { createConsoleSender } from './email.js'
import { createAvailabilityHub } from './live.js'
import { getModels } from './models.js'
import { sendBookingEmail } from './notifications.js'
import { releaseExpiredHolds } from './payments.js'
import { adminRouter } from './routes/admin.js'
import { bookingsRouter } from './routes/bookings.js'
import { jobsRouter } from './routes/jobs.js'
import { meRouter } from './routes/me.js'
import { paymentsRouter } from './routes/payments.js'
import { searchRouter } from './routes/search.js'
import { reviewsRouter } from './routes/reviews.js'
import { turfsRouter } from './routes/turfs.js'

// Builds the API. Dependencies are injected so tests can replace them:
// - connection: a Mongoose connection
// - verifyToken: checks a Firebase ID token and returns its claims ({ uid, email, name })
// - now: the server's clock; the only source of "now", never the client's
// - emailSender: { send({ to, subject, text, html }) }; logs to the console by default
// - jobsSecret: the Bearer secret the scheduled reminders job must present
// - gateway: the payment gateway (gateway.js), or null when online payment is off
// - paymentUrls: { api, client }, the public addresses the gateway posts back to and sends Players to
export function createApp({
  connection,
  verifyToken,
  now = () => new Date(),
  emailSender = createConsoleSender(),
  jobsSecret = '',
  gateway = null,
  paymentUrls = { api: 'http://localhost:4000', client: 'http://localhost:5173' },
  corsOrigins = [],
}) {
  const models = getModels(connection)
  const hub = createAvailabilityHub()
  // Fire and forget: email is sent after the response work is done and never delays or fails it
  const notify = (kind, booking) => void sendBookingEmail({ models, emailSender }, kind, booking)
  // Frees Pay-now Bookings whose 10-minute hold ran out, so their hours are Open again
  const releaseHolds = () => releaseExpiredHolds({ models, now, hub })
  const app = express()
  app.locals.releaseHolds = releaseHolds

  app.disable('x-powered-by')
  app.use(cors({ origin: corsOrigins }))
  app.use(express.json())

  app.use('/api/turfs/:turfId/reviews', reviewsRouter({ models, verifyToken, now }))
  app.use('/api/turfs', turfsRouter({ models, now, hub, releaseHolds }))
  app.use('/api/bookings', bookingsRouter({ models, verifyToken, now, hub, notify, gateway, paymentUrls, releaseHolds }))
  app.use('/api/payments', paymentsRouter({ models, now, hub, notify, gateway, paymentUrls }))
  app.use('/api/me', meRouter({ models, verifyToken, now }))
  app.use('/api/jobs', jobsRouter({ models, now, emailSender, jobsSecret, releaseHolds }))
  app.use('/api/search', searchRouter({ models, now, releaseHolds }))
  app.use('/api/admin', adminRouter({ models, verifyToken, now, hub, notify, releaseHolds }))

  app.use((_req, _res, next) => next(notFound('No such API endpoint.')))
  app.use(errorHandler)

  return app
}
