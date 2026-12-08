// Errors the handler may show to the client (status < 500 and expose: true).
export function httpError(status, code, message, details = null) {
  return Object.assign(new Error(message), { status, code, details, expose: true })
}

export const validationError = (details) => httpError(400, 'VALIDATION_ERROR', 'Invalid data.', details)
export const notFoundError = (what) => httpError(404, 'NOT_FOUND', `${what} not found.`)

// Express 5 forwards rejected promises to the error handler, so handlers can be plain async.
export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
