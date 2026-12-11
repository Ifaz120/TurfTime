import cors from 'cors'
import express from 'express'
import { errorHandler, notFound } from './errors.js'
import { createAvailabilityHub } from './live.js'
import { getModels } from './models.js'
import { adminRouter } from './routes/admin.js'
import { bookingsRouter } from './routes/bookings.js'
import { meRouter } from './routes/me.js'
import { turfsRouter } from './routes/turfs.js'

// Builds the API. Dependencies are injected so tests can replace them:
// - connection: a Mongoose connection
// - verifyToken: checks a Firebase ID token and returns its claims ({ uid, email, name })
// - now: the server's clock; the only source of "now", never the client's
export function createApp({ connection, verifyToken, now = () => new Date(), corsOrigins = [] }) {
  const models = getModels(connection)
  const hub = createAvailabilityHub()
  const app = express()

  app.disable('x-powered-by')
  app.use(cors({ origin: corsOrigins }))
  app.use(express.json())

  app.use('/api/turfs', turfsRouter({ models, now, hub }))
  app.use('/api/bookings', bookingsRouter({ models, verifyToken, now, hub }))
  app.use('/api/me', meRouter({ models, verifyToken }))
  app.use('/api/admin', adminRouter({ models, verifyToken, now, hub }))

  app.use((_req, _res, next) => next(notFound('No such API endpoint.')))
  app.use(errorHandler)

  return app
}
