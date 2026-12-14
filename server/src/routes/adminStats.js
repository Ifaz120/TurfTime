import { Router } from 'express'
import { countDays, getStatsRangeProblem, OPEN_HOURS_PER_DAY } from '@turftime/shared'
import { badRequest } from '../errors.js'
import { scopeFilter } from '../scope.js'

// The figures each Turf row has, which the total row adds up
const FIGURES = ['bookings', 'bookedHours', 'expectedRevenue', 'paidOnline', 'blockedHours', 'openHours']

// Booked hours as a share of open hours; none when Blocks took every hour off sale
function occupancy({ bookedHours, openHours }) {
  return openHours > 0 ? bookedHours / openHours : null
}

// Adds up per-Turf figures, keyed by Turf id, from one aggregation
async function sumByTurf(Model, match, sums) {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: '$turfId', ...sums } }])
  return new Map(rows.map(({ _id, ...figures }) => [_id, figures]))
}

// /api/admin/stats, mounted behind the dashboard gate in admin.js
export function adminStatsRouter({ models }) {
  const { Block, Booking, Turf } = models
  const router = Router()

  // How each Turf did from `from` to `to`, both counted. Cancelled Bookings never count,
  // and Blocked hours aren't open hours, so they don't count against Occupancy.
  router.get('/', async (req, res) => {
    const { from, to } = req.query
    const problem = getStatsRangeProblem(from, to)
    if (problem) throw badRequest('INVALID_RANGE', problem)

    const inRange = { date: { $gte: from, $lte: to }, ...scopeFilter(req) }
    const [booked, blocked] = await Promise.all([
      sumByTurf(
        Booking,
        { ...inRange, status: 'confirmed' },
        {
          bookings: { $sum: 1 },
          bookedHours: { $sum: '$hours' },
          expectedRevenue: { $sum: '$totalPrice' },
          // What was already collected through the gateway (ADR-0007); Pay at Turf stays expected
          paidOnline: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalPrice', 0] } },
        },
      ),
      sumByTurf(Block, inRange, { blockedHours: { $sum: '$hours' } }),
    ])

    // Active Turfs, and Deactivated ones that still had Bookings (not cancelled) in the range
    // An owner's figures cover only their own Turfs
    const turfs = await Turf.find({
      $and: [scopeFilter(req, undefined, '_id'), { $or: [{ active: true }, { _id: { $in: [...booked.keys()] } }] }],
    }).sort({ name: 1 })

    // Every listed Turf counts as open every day of the range, as the spec's formula has it
    const days = countDays(from, to)
    const rows = turfs.map((turf) => {
      const { bookings = 0, bookedHours = 0, expectedRevenue = 0, paidOnline = 0 } = booked.get(turf.id) ?? {}
      const { blockedHours = 0 } = blocked.get(turf.id) ?? {}
      const openHours = days * OPEN_HOURS_PER_DAY - blockedHours
      const figures = { bookings, bookedHours, expectedRevenue, paidOnline, blockedHours, openHours }
      return { turfId: turf.id, name: turf.name, active: turf.active, ...figures, occupancy: occupancy(figures) }
    })

    // The total's Occupancy is all booked hours over all open hours, not a sum of shares
    const total = Object.fromEntries(FIGURES.map((field) => [field, rows.reduce((sum, row) => sum + row[field], 0)]))
    total.occupancy = occupancy(total)

    res.json({ from, to, days, turfs: rows, total })
  })

  return router
}
