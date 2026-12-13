import { Router } from 'express'
import { formatChattogramMonth, validateReview } from '@turftime/shared'
import { requireAuth } from '../auth.js'
import { badRequest, forbidden, isDuplicateKey, notFound } from '../errors.js'
import { findPlayedBookings } from '../playedBookings.js'

export const REVIEWS_PER_PAGE = 20

// A page is the next 20 Reviews older than the cursor, "<updatedAt ms>_<id>"
function readCursor(cursor) {
  const match = /^(\d+)_([0-9a-f]{24})$/.exec(cursor ?? '')
  return match ? { at: new Date(Number(match[1])), id: match[2] } : null
}

const firstName = (name) => (name ?? '').trim().split(/\s+/)[0] ?? ''

// /api/turfs/:turfId/reviews: anyone can read; a Player with a Played Booking there can write
export function reviewsRouter({ models: { Turf, Review, Booking, User }, verifyToken, now }) {
  const router = Router({ mergeParams: true })
  const signedIn = requireAuth({ verifyToken, User })

  async function playerHasPlayed(userId, turfId) {
    return (await findPlayedBookings(Booking, userId, now(), { turfId })).length > 0
  }

  // Public: visible Reviews only, with the reviewer's first name and month. No email, phone or ids.
  router.get('/', async (req, res) => {
    const { turfId } = req.params
    if (!(await Turf.exists({ _id: turfId }))) throw notFound('There is no turf at this address.')

    const filter = { turfId, hidden: false }
    if (req.query.cursor !== undefined) {
      const cursor = readCursor(req.query.cursor)
      if (!cursor) throw badRequest('INVALID_CURSOR', 'That page of reviews does not exist.')
      filter.$or = [{ updatedAt: { $lt: cursor.at } }, { updatedAt: cursor.at, _id: { $lt: cursor.id } }]
    }
    const found = await Review.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .limit(REVIEWS_PER_PAGE + 1)
    const page = found.slice(0, REVIEWS_PER_PAGE)

    const users = await User.find({ uid: { $in: page.map((review) => review.userId) } }, { uid: 1, name: 1 })
    const nameOf = new Map(users.map((user) => [user.uid, user.name]))
    const last = page.at(-1)
    res.json({
      reviews: page.map((review) => ({
        firstName: firstName(nameOf.get(review.userId)) || 'A player',
        rating: review.rating,
        text: review.text,
        month: formatChattogramMonth(review.updatedAt),
      })),
      nextCursor: found.length > REVIEWS_PER_PAGE ? `${last.updatedAt.getTime()}_${last._id}` : null,
    })
  })

  // The caller's own Review (even if hidden), and whether they can write one
  router.get('/mine', signedIn, async (req, res) => {
    const { turfId } = req.params
    const turf = await Turf.findById(turfId)
    if (!turf) throw notFound('There is no turf at this address.')

    const review = await Review.findOne({ turfId, userId: req.user.uid })
    res.json({
      review: review && { rating: review.rating, text: review.text, hidden: review.hidden, updatedAt: review.updatedAt },
      canReview: turf.active && (await playerHasPlayed(req.user.uid, turfId)),
    })
  })

  // Creates or edits the caller's one Review of this Turf. Editing never changes the hidden flag.
  router.put('/mine', signedIn, async (req, res) => {
    const { turfId } = req.params
    if (!(await Turf.exists({ _id: turfId, active: true }))) throw notFound('There is no turf at this address.')

    const { rating, text } = req.body ?? {}
    const errors = validateReview({ rating, text })
    if (Object.keys(errors).length > 0) throw badRequest('INVALID_REVIEW', Object.values(errors)[0], errors)

    if (!(await playerHasPlayed(req.user.uid, turfId))) {
      throw forbidden('NOT_PLAYED', 'Play here first: you can review a turf after a Booking there has finished.')
    }

    const at = now()
    const write = () =>
      Review.findOneAndUpdate(
        { turfId, userId: req.user.uid },
        {
          $set: { rating, text: (text ?? '').trim(), updatedAt: at },
          $setOnInsert: { createdAt: at, hidden: false },
        },
        { upsert: true, new: true },
      )
    // Two first submits at once (a double click): the loser hits the unique index, and
    // trying again finds the Review the winner made and edits it
    const review = await write().catch((error) => {
      if (!isDuplicateKey(error)) throw error
      return write()
    })
    res.json({ review: { rating: review.rating, text: review.text, hidden: review.hidden, updatedAt: review.updatedAt } })
  })

  return router
}
