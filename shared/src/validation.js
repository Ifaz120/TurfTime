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
function nameProblem(name) {
  if (!text(name)) return 'Enter your name.'
  if (text(name).length < 3) return 'Name must be at least 3 characters.'
  return ''
}

function phoneProblem(phone) {
  if (!text(phone)) return 'Enter your phone number.'
  if (!BD_PHONE_PATTERN.test(text(phone))) return 'Enter an 11-digit Bangladeshi number, like 01712345678.'
  return ''
}

// Profile details: the name is required; the phone may be left empty (that clears it).
// Pass only the fields being changed. Returns { field: message }; empty means valid.
export function validateProfile({ name, phone }) {
  return onlyErrors({
    name: name === undefined ? '' : nameProblem(name),
    phone: phone === undefined || text(phone) === '' ? '' : phoneProblem(phone),
  })
}

export function validateBookingDetails({ name, phone, teamName, players }, sport) {
  if (!SPORTS.includes(sport)) return { sport: `Pick ${SPORTS.join(' or ')}.` }

  const { min, max } = PLAYER_LIMITS[sport]
  const count = Number(players)

  let playersError = ''
  if (players === undefined || players === null || players === '') {
    playersError = 'Enter the number of players.'
  } else if (!Number.isInteger(count) || count < min || count > max) {
    playersError = `${sport} needs ${min} to ${max} players.`
  }

  return onlyErrors({
    name: nameProblem(name),
    phone: phoneProblem(phone),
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

export const REVIEW_TEXT_MAX = 500

// Returns { field: message } for an invalid Review; empty means valid.
// The rating is a whole number from 1 to 5; the text is optional and at most 500 characters.
export function validateReview({ rating, text }) {
  const ratingError = Number.isInteger(rating) && rating >= 1 && rating <= 5 ? '' : 'Pick a rating from 1 to 5 stars.'
  let textError = ''
  if (text !== undefined && text !== null && typeof text !== 'string') textError = 'Write your review as text.'
  else if (typeof text === 'string' && text.trim().length > REVIEW_TEXT_MAX) {
    textError = `Keep your review to ${REVIEW_TEXT_MAX} characters.`
  }
  return onlyErrors({ rating: ratingError, text: textError })
}
