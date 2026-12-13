import { Router } from 'express'
import { makeTurfId, ROLES, TURF_FIELDS, validateTurfDetails } from '@turftime/shared'
import { requireRole } from '../auth.js'
import { badRequest, conflict, isDuplicateKey, notFound } from '../errors.js'
import { requireManagedTurf, scopeFilter } from '../scope.js'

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

// /api/admin/turfs, mounted behind the dashboard gate in admin.js. Turfs are never deleted.
// An owner sees and edits only their own Turfs (Deactivated ones too); adding Turfs and
// assigning owners are Admin-only.
export function adminTurfsRouter({ models }) {
  const { Turf, User } = models
  const router = Router()
  const adminOnly = requireRole(ROLES.admin)

  router.get('/', async (req, res) => {
    const turfs = await Turf.find(scopeFilter(req, undefined, '_id')).sort({ name: 1 })
    res.json({ turfs })
  })

  router.post('/', adminOnly, async (req, res) => {
    const details = checkDetails(readDetails(req.body), { isNew: true })
    try {
      const turf = await Turf.create({ ...details, _id: makeTurfId(details.name), active: true })
      res.status(201).json({ turf })
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw conflict('TURF_EXISTS', 'Another Turf already has the id this name makes. Change the name a little.')
      }
      throw error
    }
  })

  // Any details, and `active` to deactivate or reactivate. Bookings keep their own
  // copy of the Turf name and price, so edits never change existing Bookings.
  router.patch('/:id', async (req, res) => {
    requireManagedTurf(req, req.params.id)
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

  // The Turf's owners, as people (never uids or roles beyond what the Admin needs)
  async function listOwners(turfId) {
    const turf = await Turf.findById(turfId).select('+ownerIds')
    if (!turf) throw notFound('There is no such Turf.')
    const users = await User.find({ uid: { $in: turf.ownerIds } }, { uid: 1, name: 1, email: 1 }).sort({ email: 1 })
    return users.map(({ uid, name, email }) => ({ uid, name, email }))
  }

  router.get('/:id/owners', adminOnly, async (req, res) => {
    res.json({ owners: await listOwners(req.params.id) })
  })

  // Adds an owner by email. The person must have signed in once; a Player becomes a Turf owner,
  // and an Admin can't be added (they already manage every Turf, and their role must not change).
  router.post('/:id/owners', adminOnly, async (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase()
    if (!email) throw badRequest('INVALID_OWNER', 'Enter their email.', { email: 'Enter their email.' })
    if (!(await Turf.exists({ _id: req.params.id }))) throw notFound('There is no such Turf.')

    const user = await User.findOne({ email })
    if (!user) {
      const message = `No one with the email ${email} has signed in to TurfTime yet. Ask them to sign in once first.`
      throw badRequest('NO_SUCH_USER', message, { email: message })
    }
    if (user.role === ROLES.admin) {
      const message = `${email} is an Admin, who already manages every Turf.`
      throw badRequest('IS_ADMIN', message, { email: message })
    }

    await Turf.updateOne({ _id: req.params.id }, { $addToSet: { ownerIds: user.uid } })
    if (user.role === ROLES.player) await User.updateOne({ uid: user.uid }, { $set: { role: ROLES.owner } })
    res.status(201).json({ owners: await listOwners(req.params.id) })
  })

  // Takes an owner off this Turf. With no Turf left, a Turf owner goes back to being a Player;
  // an Admin's role is never touched.
  router.delete('/:id/owners/:uid', adminOnly, async (req, res) => {
    if (!(await Turf.exists({ _id: req.params.id }))) throw notFound('There is no such Turf.')
    await Turf.updateOne({ _id: req.params.id }, { $pull: { ownerIds: req.params.uid } })
    if (!(await Turf.exists({ ownerIds: req.params.uid }))) {
      await User.updateOne({ uid: req.params.uid, role: ROLES.owner }, { $set: { role: ROLES.player } })
    }
    res.json({ owners: await listOwners(req.params.id) })
  })

  return router
}
