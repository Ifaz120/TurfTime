import { Router } from 'express'
import { requireAuth } from '../auth.js'

// Who the caller is. The client uses the role only to show or hide Admin UI;
// every Admin endpoint checks the role itself.
export function meRouter({ models: { User }, verifyToken }) {
  const router = Router()
  router.use(requireAuth({ verifyToken, User }))

  router.get('/', (req, res) => {
    res.json({ user: req.user })
  })

  return router
}
