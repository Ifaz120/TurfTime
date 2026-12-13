// The roles a TurfTime account can have (ADR-0005, ADR-0006). A Turf owner runs only the
// Turfs that list them in `ownerIds`; an Admin runs every Turf and everything else.
export const ROLES = {
  player: 'player',
  owner: 'owner',
  admin: 'admin',
}

export const ROLE_NAMES = Object.values(ROLES)

// How a role is named to people, in the plural
export const ROLE_LABELS = {
  player: 'Players',
  owner: 'Turf owners',
  admin: 'Admins',
}

// Use these only to show or hide UI: the server checks the role on every dashboard request
export function isAdmin(account) {
  return account?.role === ROLES.admin
}

// Admins and Turf owners both get the dashboard; an owner's shows only their Turfs
export function canManageTurfs(account) {
  return account?.role === ROLES.admin || account?.role === ROLES.owner
}
