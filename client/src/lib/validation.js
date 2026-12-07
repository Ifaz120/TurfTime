const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateEmail(email) {
  if (!email.trim()) return 'Enter your email.'
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email, like name@example.com.'
  return ''
}

function onlyErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
}

// Sign-in forms only; Booking details are validated by @turftime/shared.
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
