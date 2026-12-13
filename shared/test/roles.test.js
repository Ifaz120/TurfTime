import { describe, expect, it } from 'vitest'
import { canManageTurfs, isAdmin, ROLES } from '../src/index.js'

describe('roles', () => {
  it('lets Admins and Turf owners open the dashboard, but not Players or signed-out visitors', () => {
    expect(canManageTurfs({ role: ROLES.admin })).toBe(true)
    expect(canManageTurfs({ role: ROLES.owner })).toBe(true)
    expect(canManageTurfs({ role: ROLES.player })).toBe(false)
    expect(canManageTurfs(null)).toBe(false)
  })

  it('treats only Admins as Admins', () => {
    expect(isAdmin({ role: ROLES.admin })).toBe(true)
    expect(isAdmin({ role: ROLES.owner })).toBe(false)
  })
})
