const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BD_PHONE_PATTERN = /^01[3-9]\d{8}$/

export const PLAYER_LIMITS = {
  Football: { min: 5, max: 22 },
  Cricket: { min: 6, max: 22 },
}

function validateEmail(email) {
  if (!email.trim()) return 'Enter your email.'
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email, like name@example.com.'
  return ''
}

function onlyErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}

// Each validate function returns { field: message }; empty means valid
export function validateLogin({ email, password }) {
  return onlyErrors({
    email: validateEmail(email),
    password: password ? '' : 'Enter your password.',
  })
}

export function validateSignup({ fullName, email, password, confirmPassword }) {
  let passwordError = ''
  if (!password) passwordError = 'Create a password.'
  else if (password.length < 6) passwordError = 'Password must be at least 6 characters.'

  let confirmError = ''
  if (!confirmPassword) confirmError = 'Type your password again.'
  else if (confirmPassword !== password) confirmError = 'Passwords do not match.'

  return onlyErrors({
    fullName: fullName.trim() ? '' : 'Enter your full name.',
    email: validateEmail(email),
    password: passwordError,
    confirmPassword: confirmError,
  })
}

export function validateBooking({ name, phone, teamName, players }, sport) {
  const { min, max } = PLAYER_LIMITS[sport]
  const count = Number(players)

  let nameError = ''
  if (!name.trim()) nameError = 'Enter your name.'
  else if (name.trim().length < 3) nameError = 'Name must be at least 3 characters.'

  let phoneError = ''
  if (!phone.trim()) phoneError = 'Enter your phone number.'
  else if (!BD_PHONE_PATTERN.test(phone.trim())) {
    phoneError = 'Enter an 11-digit Bangladeshi number, like 01712345678.'
  }

  let playersError = ''
  if (!players) playersError = 'Enter the number of players.'
  else if (!Number.isInteger(count) || count < min || count > max) {
    playersError = `${sport} needs ${min} to ${max} players.`
  }

  return onlyErrors({
    name: nameError,
    phone: phoneError,
    teamName: teamName.trim() ? '' : 'Enter your team name.',
    players: playersError,
  })
}
