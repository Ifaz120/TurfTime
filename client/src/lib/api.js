// The TurfTime API's base URL; empty means the same origin
const API_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '')

// Thrown for any failed request. `message` can be shown to the Player as-is.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

// The full URL of an API path, for things that can't use apiFetch (like EventSource)
export function apiUrl(path) {
  return `${API_URL}${path}`
}

// Options: method, body (sent as JSON) and token (a Firebase ID token, for signed-in routes).
// No timeout on purpose: the free API host sleeps when idle, so the first
// request can take up to a minute while it wakes up.
export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Could not reach TurfTime. Check your connection and try again.')
  }

  // Done, with nothing to send back (like removing a Block)
  if (response.status === 204) return null

  const payload = await response.json().catch(() => null)
  if (response.ok && payload === null) {
    // Usually VITE_API_URL points somewhere that isn't the TurfTime API
    throw new ApiError(response.status, 'BAD_RESPONSE', 'TurfTime sent an unexpected reply. Please try again.')
  }
  if (!response.ok) {
    const error = payload?.error
    const apiError = new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? 'Something went wrong. Please try again.',
    )
    // Field-level messages, as { field: message }, for 400 responses
    apiError.fields = error?.fields ?? {}
    throw apiError
  }
  return payload
}
