import { Router } from 'express'
import mongoose from 'mongoose'
import { ROLES } from '@turftime/shared'
import { requireRole } from '../auth.js'
import { badRequest, notFound } from '../errors.js'
import { scopeFilter } from '../scope.js'

// /api/admin/reviews, mounted behind the dashboard gate in admin.js. Reviews are hidden, never deleted.
// A Turf owner can read the Reviews of their own Turfs, hidden ones too; only an Admin hides or unhides.
export function adminReviewsRouter({ models: { Review, Turf, User }, now }) {
  const router = Router()

  function present(review, turfNames, userNames) {
    return {
      id: String(review._id),
      turfId: review.turfId,
      turfName: turfNames.get(review.turfId) ?? review.turfId,
      reviewer: userNames.get(review.userId) ?? 'Unknown',
      rating: review.rating,
      text: review.text,
      hidden: review.hidden,
      hiddenAt: review.hiddenAt ?? null,
      updatedAt: review.updatedAt,
    }
  }

  async function presentAll(reviews) {
    const turfs = await Turf.find({ _id: { $in: reviews.map((review) => review.turfId) } }, { name: 1 })
    const users = await User.find({ uid: { $in: reviews.map((review) => review.userId) } }, { uid: 1, name: 1 })
    const turfNames = new Map(turfs.map((turf) => [turf.id, turf.name]))
    const userNames = new Map(users.map((user) => [user.uid, user.name || user.email]))
    return reviews.map((review) => present(review, turfNames, userNames))
  }

  // Every Review, newest first; optionally one Turf and/or only hidden or only visible ones
  router.get('/', async (req, res) => {
    const { turfId, hidden } = req.query
    const filter = scopeFilter(req, turfId)
    if (hidden !== undefined) {
      if (hidden !== 'true' && hidden !== 'false') throw badRequest('INVALID_FILTER', 'hidden must be true or false.')
      filter.hidden = hidden === 'true'
    }
    const reviews = await Review.find(filter).sort({ updatedAt: -1, _id: -1 })
    res.json({ reviews: await presentAll(reviews) })
  })

  async function setHidden(req, res, hidden) {
    const { id } = req.params
    const update = hidden
      ? { hidden: true, hiddenBy: req.user.uid, hiddenAt: now() }
      : { hidden: false, $unset: { hiddenBy: '', hiddenAt: '' } }
    const review = mongoose.isValidObjectId(id) ? await Review.findByIdAndUpdate(id, update, { new: true }) : null
    if (!review) throw notFound('There is no such review.')
    const [shown] = await presentAll([review])
    res.json({ review: shown })
  }

  router.post('/:id/hide', requireRole(ROLES.admin), (req, res) => setHidden(req, res, true))
  router.post('/:id/unhide', requireRole(ROLES.admin), (req, res) => setHidden(req, res, false))

  return router
}
