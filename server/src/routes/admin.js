import { Router } from 'express'
import { ROLES } from '@turftime/shared'
import { requireAuth, requireRole } from '../auth.js'
import { loadScope } from '../scope.js'
import { adminBlocksRouter } from './adminBlocks.js'
import { adminBookingsRouter } from './adminBookings.js'
import { adminReviewsRouter } from './adminReviews.js'
import { adminStatsRouter } from './adminStats.js'
import { adminTurfsRouter } from './adminTurfs.js'

// Everything under /api/admin, the dashboard's API: signed in, and an Admin or Turf owner on this very
// request (ADR-0005, ADR-0006). An owner's requests are limited to their own Turfs by req.managedTurfIds.
// One router per resource behind this one gate; Admin-only actions say so on their own routes.
export function adminRouter({ models, verifyToken, now, hub, notify, releaseHolds }) {
  const router = Router()
  router.use(requireAuth({ verifyToken, User: models.User }), requireRole(ROLES.admin, ROLES.owner), loadScope(models))
  router.use('/bookings', adminBookingsRouter({ models, now, hub, notify, releaseHolds }))
  router.use('/turfs', adminTurfsRouter({ models }))
  router.use('/blocks', adminBlocksRouter({ models, now, hub }))
  router.use('/reviews', adminReviewsRouter({ models, now }))
  router.use('/stats', adminStatsRouter({ models }))
  return router
}
