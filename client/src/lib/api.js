// The TurfTime API's base URL; empty means the same origin
const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

// Thrown for any failed request. `message` can be shown to the Player as-is.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

// No timeout on purpose: the free API host sleeps when idle, so the first
// request can take up to a minute while it wakes up.
export async function apiFetch(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
    })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Could not reach TurfTime. Check your connection and try again.')
  }

  const body = await response.json().catch(() => null)
  if (response.ok && body === null) {
    // Usually VITE_API_URL points somewhere that isn't the TurfTime API
    throw new ApiError(response.status, 'BAD_RESPONSE', 'TurfTime sent an unexpected reply. Please try again.')
  }
  if (!response.ok) {
    const error = body?.error
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? 'Something went wrong. Please try again.',
    )
  }
  return body
}
