import { Router } from 'express'
import { getNearbyStartHours, getSearchProblem, isRangeOpen, SPORTS } from '@turftime/shared'
import { badRequest } from '../errors.js'
import { withRatings } from '../ratings.js'

// Reads a whole number from a query string; anything else is NaN
function readInteger(value) {
  return typeof value === 'string' && /^\d{1,2}$/.test(value) ? Number(value) : NaN
}

// "When do you want to play?": which Turfs are Open at a date, start hour and length.
// Public. The response holds Turfs and hours only: no Booking, Block, reason or user data.
export function searchRouter({ models: { Turf, Slot, Review }, now, releaseHolds }) {
  const router = Router()

  router.get('/', async (req, res) => {
    const { date, sport } = req.query
    const startHour = readInteger(req.query.startHour)
    const hours = readInteger(req.query.hours)
    const currentTime = now()

    const problem = getSearchProblem({ date, startHour, hours, now: currentTime })
    if (problem) throw badRequest('INVALID_SEARCH', problem)
    if (sport !== undefined && !SPORTS.includes(sport)) {
      throw badRequest('INVALID_SEARCH', `Pick ${SPORTS.join(' or ')}.`)
    }

    await releaseHolds()
    const turfs = await Turf.find(sport ? { active: true, sports: sport } : { active: true }).sort({ name: 1 })
    // Booked and Blocked hours alike are not Open; one query covers every Turf
    const slots = await Slot.find({ date, turfId: { $in: turfs.map((turf) => turf._id) } }, { turfId: 1, hour: 1 })
    const takenByTurf = new Map()
    for (const { turfId, hour } of slots) {
      takenByTurf.set(turfId, [...(takenByTurf.get(turfId) ?? []), hour])
    }

    const withRating = await withRatings(Review, turfs)
    const results = withRating.map((turf) => {
      const takenHours = takenByTurf.get(turf.id) ?? []
      const range = { date, startHour, hours, takenHours, now: currentTime }
      return isRangeOpen(range)
        ? { turf, status: 'open' }
        : { turf, status: 'taken', alternatives: getNearbyStartHours(range) }
    })
    // Open Turfs first; each group keeps the usual Turf order
    results.sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open'))

    res.json({ date, startHour, hours, results })
  })

  return router
}
