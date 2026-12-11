const BD_PHONE_PATTERN = /^01[3-9]\d{8}$/

export const SPORTS = ['Football', 'Cricket']

export const PLAYER_LIMITS = {
  Football: { min: 5, max: 22 },
  Cricket: { min: 6, max: 22 },
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function onlyErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}

// Returns { field: message } for each invalid detail; empty means valid.
// Values may come from a form (strings) or a request body (anything).
export function validateBookingDetails({ name, phone, teamName, players }, sport) {
  if (!SPORTS.includes(sport)) return { sport: `Pick ${SPORTS.join(' or ')}.` }

  const { min, max } = PLAYER_LIMITS[sport]
  const count = Number(players)

  let nameError = ''
  if (!text(name)) nameError = 'Enter your name.'
  else if (text(name).length < 3) nameError = 'Name must be at least 3 characters.'

  let phoneError = ''
  if (!text(phone)) phoneError = 'Enter your phone number.'
  else if (!BD_PHONE_PATTERN.test(text(phone))) {
    phoneError = 'Enter an 11-digit Bangladeshi number, like 01712345678.'
  }

  let playersError = ''
  if (players === undefined || players === null || players === '') {
    playersError = 'Enter the number of players.'
  } else if (!Number.isInteger(count) || count < min || count > max) {
    playersError = `${sport} needs ${min} to ${max} players.`
  }

  return onlyErrors({
    name: nameError,
    phone: phoneError,
    teamName: text(teamName) ? '' : 'Enter your team name.',
    players: playersError,
  })
}

export const CANCELLATION_REASON_MAX = 200

// Returns the message for an invalid Cancellation reason, or '' when it's fine.
// The reason is shown to the Player, so it's required and kept short.
export function getCancellationReasonProblem(reason) {
  if (!text(reason)) return 'Give a reason: the Player will see it.'
  if (text(reason).length > CANCELLATION_REASON_MAX) {
    return `Keep the reason to ${CANCELLATION_REASON_MAX} characters.`
  }
  return ''
}
