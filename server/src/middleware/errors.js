// Error handling shared by every route.

// Throw this from a route to send a specific status code and message:
//   throw new HttpError(404, 'Group hike not found')
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Any request that matched no route ends here.
export function notFound(req, res, next) {
  next(new HttpError(404, `No route for ${req.method} ${req.originalUrl}`))
}

// Last middleware in app.js. Every error ends up here and is sent as
// JSON in the same shape: { "error": "message" }.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Body that isn't valid JSON (thrown by express.json())
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' })
  }

  const status = err.status || 500
  // Unexpected errors: log the details, but don't show them to the user
  if (status >= 500) console.error(err)
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server' : err.message })
}
