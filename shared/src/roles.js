// The roles a TurfTime account can have (ADR-0005). Turf owners will become a third role.
export const ROLES = {
  player: 'player',
  admin: 'admin',
}

export const ROLE_NAMES = Object.values(ROLES)

// How a role is named to people, in the plural
export const ROLE_LABELS = {
  player: 'Players',
  admin: 'Admins',
}

// Use it only to show or hide UI: the server checks the role on every Admin request
export function isAdmin(account) {
  return account?.role === ROLES.admin
}
