import { Router } from 'express'
import { checkBlockRange, formatTimeRange, getBlockReasonProblem, hasBlockStarted, isDateString } from '@turftime/shared'
import mongoose from 'mongoose'
import { badRequest, conflict, forbidden, isDuplicateKey, notFound } from '../errors.js'
import { SLOT_KINDS } from '../models.js'
import { canManageTurf, scopeFilter } from '../scope.js'

function invalid(fields) {
  return badRequest('INVALID_BLOCK', Object.values(fields)[0], fields)
}

// /api/admin/blocks, mounted behind the dashboard gate in admin.js
export function adminBlocksRouter({ models, now, hub }) {
  const { Block, Slot, Turf } = models
  const router = Router()

  // A day's Blocks with their reasons, shown beside that day's Bookings. Optionally one Turf.
  router.get('/', async (req, res) => {
    const { date, turfId } = req.query
    if (!isDateString(date)) throw badRequest('INVALID_DATE', 'Pick a date.')

    const filter = { date, ...scopeFilter(req, turfId) }
    const blocks = await Block.find(filter).sort({ turfId: 1, startHour: 1 })
    res.json({ blocks })
  })

  router.post('/', async (req, res) => {
    const { turfId, date, startHour, hours, reason } = await checkBlock(req, req.body ?? {})

    // The Block and one Slot per hour are saved together or not at all. If any hour is
    // already taken, the unique Slot index rolls it all back (ADR-0004).
    const block = await saveBlock({ turfId, date, startHour, hours }, async (session) => {
      const [created] = await Block.create(
        [{ turfId, date, startHour, hours, reason, createdBy: req.user.uid }],
        { session },
      )
      const slots = Array.from({ length: hours }, (_, index) => ({
        turfId,
        date,
        hour: startHour + index,
        kind: SLOT_KINDS.block,
        blockId: created._id,
      }))
      await Slot.insertMany(slots, { session })
      return created
    })

    hub.publish(block.turfId, block.date)
    res.status(201).json({ block })
  })

  // Takes a Block away before it starts: the Block and its Slots go together, and
  // its hours are Open again
  router.delete('/:id', async (req, res) => {
    const { id } = req.params
    const removed = await Block.db.transaction(async (session) => {
      const block = mongoose.isValidObjectId(id) ? await Block.findById(id).session(session) : null
      // A Block on a Turf the caller doesn't manage is "not found". Whoever made it, the Turf's owner can remove it.
      if (!block || !canManageTurf(req, block.turfId)) throw notFound('There is no such Block.')
      if (hasBlockStarted(block, now())) {
        throw forbidden('BLOCK_STARTED', 'This Block has already started, so it can no longer be removed.')
      }
      await Slot.deleteMany({ blockId: block._id }, { session })
      await block.deleteOne({ session })
      return block
    })

    hub.publish(removed.turfId, removed.date)
    res.status(204).end()
  })

  // Returns the Block to save, or throws 400 with field messages. Uses the server's clock.
  // `wholeDay: true` takes the place of startHour and hours.
  async function checkBlock(req, { turfId, date, startHour, hours, wholeDay, reason }) {
    const turf = typeof turfId === 'string' && canManageTurf(req, turfId) ? await Turf.exists({ _id: turfId }) : null
    if (!turf) throw invalid({ turfId: 'Pick a Turf.' })

    const reasonProblem = getBlockReasonProblem(reason)
    if (reasonProblem) throw invalid({ reason: reasonProblem })

    const { range, problem } = checkBlockRange({ date, startHour, hours, wholeDay: wholeDay === true, now: now() })
    if (problem) throw invalid({ slot: problem })

    return { turfId, date, ...range, reason: reason.trim() }
  }

  async function saveBlock({ turfId, date, startHour, hours }, work) {
    try {
      return await Block.db.transaction(work)
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
      throw await slotsTaken({ turfId, date, startHour, hours })
    }
  }

  // The 409 for a Block that clashes. `hours` lists every taken hour; the message
  // names the booked ones and the Blocked ones apart.
  async function slotsTaken({ turfId, date, startHour, hours }) {
    const taken = await Slot.find({ turfId, date, hour: { $gte: startHour, $lt: startHour + hours } }).sort({ hour: 1 })
    const timesOf = (kind) =>
      taken
        .filter((slot) => slot.kind === kind)
        .map((slot) => formatTimeRange(slot.hour, 1))
        .join(', ')
    const parts = []
    const booked = timesOf(SLOT_KINDS.booking)
    const blocked = timesOf(SLOT_KINDS.block)
    if (booked) parts.push(`Already booked: ${booked}. Cancel those Bookings first, or Block other hours.`)
    if (blocked) parts.push(`Already Blocked: ${blocked}.`)
    const message = parts.join(' ') || 'Some of these hours were just taken. Check the day again.'
    return conflict('SLOTS_TAKEN', message, { hours: taken.map((slot) => slot.hour) })
  }

  return router
}
