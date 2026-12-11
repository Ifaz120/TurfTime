import { ROLES } from '@turftime/shared'
import { getModels } from './models.js'

// Sets someone's role by email (ADR-0005) and returns the email as matched.
// The person must have signed in once, since that creates their document.
// Firebase emails are lowercase, so the email is trimmed and lowercased first.
async function setRole(connection, email, role) {
  const { User } = getModels(connection)
  const normalized = String(email ?? '').trim().toLowerCase()
  const result = await User.updateOne({ email: normalized }, { $set: { role } })
  if (result.matchedCount === 0) {
    throw new Error(`No one with the email ${normalized} has signed in to TurfTime yet. Ask them to sign in once first.`)
  }
  return normalized
}

export function makeAdmin(connection, email) {
  return setRole(connection, email, ROLES.admin)
}

export function removeAdmin(connection, email) {
  return setRole(connection, email, ROLES.player)
}
