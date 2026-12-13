import { Router } from 'express'
import { getBookingEnd, validateProfile } from '@turftime/shared'
import { requireAuth } from '../auth.js'
import { badRequest } from '../errors.js'
import { findPlayedBookings } from '../playedBookings.js'

// Who the caller is, and their Profile. The client uses the role only to show or hide
// Admin UI; every Admin endpoint checks the role itself.
export function meRouter({ models: { Booking, User }, verifyToken, now }) {
  const router = Router()
  router.use(requireAuth({ verifyToken, User }))

  router.get('/', (req, res) => {
    res.json({ user: req.user })
  })

  // Name and phone only: email and role can't be changed here, and are ignored if sent.
  // An empty phone clears it. Existing Bookings keep the details they were made with.
  router.patch('/', async (req, res) => {
    const { name, phone } = req.body ?? {}
    const errors = validateProfile({ name, phone })
    if (Object.keys(errors).length > 0) {
      throw badRequest('INVALID_PROFILE', Object.values(errors)[0], errors)
    }

    const changes = {}
    if (name !== undefined) changes.name = name.trim()
    if (phone !== undefined) changes.phone = typeof phone === 'string' ? phone.trim() : ''
    const user = await User.findOneAndUpdate({ uid: req.user.uid }, { $set: changes }, { new: true, lean: true })
    res.json({ user: { ...req.user, name: user.name, phone: user.phone ?? '' } })
  })

  // The Player's Played Bookings (never cancelled, last Slot ended) and their Favourite Turf:
  // the Turf played most, the most recently played winning a tie. The name is the Booking's
  // own copy, so a renamed or Deactivated Turf keeps the name it had.
  router.get('/summary', async (req, res) => {
    const currentTime = now()
    const played = await findPlayedBookings(Booking, req.user.uid, currentTime)

    const byTurf = new Map()
    for (const booking of played) {
      const entry = byTurf.get(booking.turfId) ?? { id: booking.turfId, name: '', count: 0, lastEnd: 0 }
      const end = getBookingEnd(booking).getTime()
      entry.count += 1
      if (end >= entry.lastEnd) Object.assign(entry, { name: booking.turfName, lastEnd: end })
      byTurf.set(booking.turfId, entry)
    }
    const favourite = [...byTurf.values()].sort((a, b) => b.count - a.count || b.lastEnd - a.lastEnd)[0]

    res.json({
      playedBookings: played.length,
      favouriteTurf: favourite ? { id: favourite.id, name: favourite.name } : null,
    })
  })

  return router
}
