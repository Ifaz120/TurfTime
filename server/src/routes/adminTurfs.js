import { Router } from 'express'
import { makeTurfId, TURF_FIELDS, validateTurfDetails } from '@turftime/shared'
import { badRequest, conflict, notFound } from '../errors.js'

const DUPLICATE_KEY = 11000

function trim(value) {
  return typeof value === 'string' ? value.trim() : value
}

// The details sent, cleaned up. Only these fields can be set: anything else in the
// body (an id, ownerIds) is ignored, since a Turf's id never changes once it's made.
function readDetails(body = {}) {
  const sent = Object.fromEntries(TURF_FIELDS.filter((field) => field in body).map((field) => [field, body[field]]))
  for (const field of ['name', 'location', 'image', 'description']) {
    if (field in sent) sent[field] = trim(sent[field])
  }
  if (Array.isArray(sent.amenities)) sent.amenities = sent.amenities.map(trim)
  return sent
}

// Checks a whole Turf's details, then turns form-typed rates into numbers
function checkDetails(details, options) {
  const fields = validateTurfDetails(details, options)
  if (Object.keys(fields).length > 0) throw badRequest('INVALID_TURF', Object.values(fields)[0], fields)
  return { ...details, dayRate: Number(details.dayRate), peakRate: Number(details.peakRate) }
}

// /api/admin/turfs, mounted behind the Admin gate in admin.js. Turfs are never deleted.
export function adminTurfsRouter({ models }) {
  const { Turf } = models
  const router = Router()

  router.get('/', async (_req, res) => {
    const turfs = await Turf.find().sort({ name: 1 })
    res.json({ turfs })
  })

  router.post('/', async (req, res) => {
    const details = checkDetails(readDetails(req.body), { isNew: true })
    try {
      const turf = await Turf.create({ ...details, _id: makeTurfId(details.name), active: true })
      res.status(201).json({ turf })
    } catch (error) {
      if (error.code === DUPLICATE_KEY) {
        throw conflict('TURF_EXISTS', 'Another Turf already has the id this name makes. Change the name a little.')
      }
      throw error
    }
  })

  // Any details, and `active` to deactivate or reactivate. Bookings keep their own
  // copy of the Turf name and price, so edits never change existing Bookings.
  router.patch('/:id', async (req, res) => {
    const turf = await Turf.findById(req.params.id)
    if (!turf) throw notFound('There is no such Turf.')

    const { active } = req.body ?? {}
    if (active !== undefined && typeof active !== 'boolean') {
      throw badRequest('INVALID_TURF', 'Active must be true or false.', { active: 'Active must be true or false.' })
    }

    // Only a request that changes details re-checks them, so deactivating always works
    const sent = readDetails(req.body)
    if (Object.keys(sent).length > 0) {
      const current = Object.fromEntries(TURF_FIELDS.map((field) => [field, turf.get(field)]))
      turf.set(checkDetails({ ...current, ...sent }))
    }
    if (active !== undefined) turf.active = active
    await turf.save()
    res.json({ turf })
  })

  return router
}
