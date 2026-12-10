import { Router } from 'express'
import { DAYS_TO_SHOW, isWithinBookingWindow } from '@turftime/shared'
import { badRequest, notFound } from '../errors.js'
import { streamAvailability } from '../live.js'

export function turfsRouter({ models: { Turf, Slot }, now, hub }) {
  const router = Router()

  router.get('/', async (_req, res) => {
    const turfs = await Turf.find({ active: true }).sort({ name: 1 })
    res.json({ turfs })
  })

  async function findActiveTurf(turfId) {
    const turf = await Turf.findOne({ _id: turfId, active: true })
    if (!turf) throw notFound('There is no turf at this address.')
    return turf
  }

  router.get('/:turfId', async (req, res) => {
    res.json({ turf: await findActiveTurf(req.params.turfId) })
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

  // Taken hours only: no Booking or user data leaves this endpoint
  router.get('/:turfId/availability', async (req, res) => {
    const { turfId, date } = await readAvailabilityQuery(req)
    const slots = await Slot.find({ turfId, date }, { hour: 1 }).sort({ hour: 1 })
    res.json({ turfId, date, takenHours: slots.map((slot) => slot.hour) })
  })

  // Sends an "availability" event whenever the taken hours change; the client then refetches
  router.get('/:turfId/availability/stream', async (req, res) => {
    streamAvailability(req, res, hub, await readAvailabilityQuery(req))
  })

  return router
}
