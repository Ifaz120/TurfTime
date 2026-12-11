import { describe, expect, it } from 'vitest'
import { getCancellationReasonProblem, validateBookingDetails } from '../src/index.js'

const valid = { name: 'Rahim Uddin', phone: '01712345678', teamName: 'Port City Strikers', players: 10 }

describe('validateBookingDetails', () => {
  it('accepts valid details', () => {
    expect(validateBookingDetails(valid, 'Football')).toEqual({})
  })

  it('accepts players typed into a form as text', () => {
    expect(validateBookingDetails({ ...valid, players: '10' }, 'Football')).toEqual({})
  })

  it('requires a name of at least 3 characters', () => {
    expect(validateBookingDetails({ ...valid, name: '  ' }, 'Football')).toEqual({
      name: 'Enter your name.',
    })
    expect(validateBookingDetails({ ...valid, name: 'Al' }, 'Football')).toEqual({
      name: 'Name must be at least 3 characters.',
    })
  })

  it('requires an 11-digit Bangladeshi mobile number', () => {
    const message = 'Enter an 11-digit Bangladeshi number, like 01712345678.'
    expect(validateBookingDetails({ ...valid, phone: '01212345678' }, 'Football')).toEqual({ phone: message })
    expect(validateBookingDetails({ ...valid, phone: '0171234567' }, 'Football')).toEqual({ phone: message })
    expect(validateBookingDetails({ ...valid, phone: '' }, 'Football')).toEqual({
      phone: 'Enter your phone number.',
    })
  })

  it('requires a team name', () => {
    expect(validateBookingDetails({ ...valid, teamName: '' }, 'Football')).toEqual({
      teamName: 'Enter your team name.',
    })
  })

  it('applies each sport its own player limits', () => {
    expect(validateBookingDetails({ ...valid, players: 5 }, 'Football')).toEqual({})
    expect(validateBookingDetails({ ...valid, players: 5 }, 'Cricket')).toEqual({
      players: 'Cricket needs 6 to 22 players.',
    })
    expect(validateBookingDetails({ ...valid, players: 23 }, 'Football')).toEqual({
      players: 'Football needs 5 to 22 players.',
    })
    expect(validateBookingDetails({ ...valid, players: 7.5 }, 'Cricket')).toEqual({
      players: 'Cricket needs 6 to 22 players.',
    })
  })

  it('reports missing fields and wrong types instead of throwing', () => {
    expect(validateBookingDetails({ name: 42, phone: null, players: '' }, 'Football')).toEqual({
      name: 'Enter your name.',
      phone: 'Enter your phone number.',
      teamName: 'Enter your team name.',
      players: 'Enter the number of players.',
    })
  })

  it('rejects an unknown sport', () => {
    expect(validateBookingDetails(valid, 'Tennis')).toEqual({ sport: 'Pick Football or Cricket.' })
  })
})

describe('getCancellationReasonProblem', () => {
  it('accepts a reason, ignoring the spaces around it', () => {
    expect(getCancellationReasonProblem('  Floodlights are being repaired.  ')).toBe('')
  })

  it('accepts exactly 200 characters', () => {
    expect(getCancellationReasonProblem('x'.repeat(200))).toBe('')
  })

  it.each([undefined, null, '', '   ', 42])('requires a reason, refusing %j', (reason) => {
    expect(getCancellationReasonProblem(reason)).toBe('Give a reason: the Player will see it.')
  })

  it('refuses over 200 characters', () => {
    expect(getCancellationReasonProblem('x'.repeat(201))).toBe('Keep the reason to 200 characters.')
  })
})
