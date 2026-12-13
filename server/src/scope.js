import { ROLES } from '@turftime/shared'
import { notFound } from './errors.js'

// Which Turfs the signed-in Admin or Turf owner may manage (ADR-0006).
// An Admin manages every Turf; an owner only those that list them in ownerIds. Looked up on
// every request, so removing an owner applies to their very next one.
// Sets req.managedTurfIds: null for an Admin (no limit), otherwise the owner's Turf ids,
// including Deactivated Turfs, so an owner can reactivate theirs.
export function loadScope({ Turf }) {
  return async (req, _res, next) => {
    if (req.user.role === ROLES.admin) {
      req.managedTurfIds = null
    } else {
      const turfs = await Turf.find({ ownerIds: req.user.uid }, { _id: 1 })
      req.managedTurfIds = turfs.map((turf) => turf.id)
    }
    next()
  }
}

export function canManageTurf(req, turfId) {
  return req.managedTurfIds === null || req.managedTurfIds.includes(turfId)
}

// Throws "not found" for a Turf outside the caller's scope, so an owner can't tell
// another Turf exists
export function requireManagedTurf(req, turfId, message = 'There is no such Turf.') {
  if (!canManageTurf(req, turfId)) throw notFound(message)
}

// A Mongo filter on `field` (default turfId) limited to the caller's Turfs, and to
// `requestedTurfId` when one is asked for. A Turf outside the scope matches nothing.
export function scopeFilter(req, requestedTurfId, field = 'turfId') {
  const asked = requestedTurfId ? String(requestedTurfId) : null
  if (req.managedTurfIds === null) return asked ? { [field]: asked } : {}
  if (asked) return { [field]: req.managedTurfIds.includes(asked) ? asked : { $in: [] } }
  return { [field]: { $in: req.managedTurfIds } }
}
