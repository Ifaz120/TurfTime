import { Router } from 'express'
import { DAYS_TO_SHOW, isWithinBookingWindow } from '@turftime/shared'
import { badRequest, notFound } from '../errors.js'
import { streamAvailability } from '../live.js'
import { SLOT_KINDS } from '../models.js'
import { withRatings } from '../ratings.js'

export function turfsRouter({ models: { Turf, Slot, Review }, now, hub, releaseHolds }) {
  const router = Router()

  router.get('/', async (_req, res) => {
    const turfs = await Turf.find({ active: true }).sort({ name: 1 })
    res.json({ turfs: await withRatings(Review, turfs) })
  })

  async function findActiveTurf(turfId) {
    const turf = await Turf.findOne({ _id: turfId, active: true })
    if (!turf) throw notFound('There is no turf at this address.')
    return turf
  }

  router.get('/:turfId', async (req, res) => {
    const [turf] = await withRatings(Review, [await findActiveTurf(req.params.turfId)])
    res.json({ turf })
  })

  // The Turf and date asked for, once both are known to be valid
  async function readAvailabilityQuery(req) {
    const { turfId } = req.params
    const { date } = req.query
    await findActiveTurf(turfId)
    if (!isWithinBookingWindow(date, now())) {
      throw badRequest('INVALID_DATE', `Pick a date from today to ${DAYS_TO_SHOW - 1} days ahead.`)
    }
    return { turfId, date }
  }

  // Booked and Unavailable (Blocked) hours only: no Booking, Block, reason or user data
  // leaves this endpoint
  router.get('/:turfId/availability', async (req, res) => {
    const { turfId, date } = await readAvailabilityQuery(req)
    await releaseHolds()
    const slots = await Slot.find({ turfId, date }, { hour: 1, kind: 1 }).sort({ hour: 1 })
    const hoursOf = (kind) => slots.filter((slot) => slot.kind === kind).map((slot) => slot.hour)
    res.json({ turfId, date, bookedHours: hoursOf(SLOT_KINDS.booking), unavailableHours: hoursOf(SLOT_KINDS.block) })
  })

  // Sends an "availability" event whenever the booked or Unavailable hours change; the client then refetches
  router.get('/:turfId/availability/stream', async (req, res) => {
    streamAvailability(req, res, hub, await readAvailabilityQuery(req))
  })

  return router
}
