import { Router } from 'express'
import { ROLES } from '@turftime/shared'
import { requireAuth, requireRole } from '../auth.js'
import { adminBlocksRouter } from './adminBlocks.js'
import { adminBookingsRouter } from './adminBookings.js'
import { adminReviewsRouter } from './adminReviews.js'
import { adminStatsRouter } from './adminStats.js'
import { adminTurfsRouter } from './adminTurfs.js'

// Everything under /api/admin: signed in, and an Admin on this very request (ADR-0005).
// One router per resource behind this one gate.
export function adminRouter({ models, verifyToken, now, hub, notify }) {
  const router = Router()
  router.use(requireAuth({ verifyToken, User: models.User }), requireRole(ROLES.admin))
  router.use('/bookings', adminBookingsRouter({ models, now, hub, notify }))
  router.use('/turfs', adminTurfsRouter({ models }))
  router.use('/blocks', adminBlocksRouter({ models, now, hub }))
  router.use('/reviews', adminReviewsRouter({ models, now }))
  router.use('/stats', adminStatsRouter({ models }))
  return router
}
