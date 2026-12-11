import { Router } from 'express'
import { ROLES } from '@turftime/shared'
import { requireAuth, requireRole } from '../auth.js'

// Everything under /api/admin: signed in, and an Admin on this very request (ADR-0005).
// The Admin endpoints themselves arrive with #12 onwards.
export function adminRouter({ models: { User }, verifyToken }) {
  const router = Router()
  router.use(requireAuth({ verifyToken, User }), requireRole(ROLES.admin))
  return router
}
