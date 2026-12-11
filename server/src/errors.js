// An error with an HTTP status and a message the client can show as-is
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function badRequest(code, message, fields) {
  const error = new HttpError(400, code, message)
  if (fields) error.fields = fields
  return error
}

export function forbidden(code, message) {
  return new HttpError(403, code, message)
}

// `details` are extra fields for the client, like the hours that clashed
export function conflict(code, message, details) {
  const error = new HttpError(409, code, message)
  if (details) error.details = details
  return error
}

// MongoDB's error for a write that breaks a unique index, like a taken Slot (ADR-0004)
export function isDuplicateKey(error) {
  return error?.code === 11000
}

export function notFound(message = 'Not found.') {
  return new HttpError(404, 'NOT_FOUND', message)
}

// Every error leaves the API as { error: { code, message } }, plus { fields } for a 400 with
// field messages and any details a 409 carries
export function errorHandler(error, _req, res, _next) {
  if (error instanceof HttpError) {
    const body = { ...error.details, code: error.code, message: error.message }
    if (error.fields) body.fields = error.fields
    res.status(error.status).json({ error: body })
    return
  }
  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'The request body is not valid JSON.' } })
    return
  }
  console.error(error)
  res
    .status(500)
    .json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } })
}
