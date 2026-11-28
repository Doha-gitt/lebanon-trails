// Protects routes so only logged-in users (with a valid JWT) can use them.
// Usage: router.post('/something', requireAuth, handler)
// After it runs, req.user is { id, name, email } from the token.
//
// Owned by Tala (authentication). This first version lets other routes be
// built and tested before login is finished. Tala's login route must sign
// tokens with the same secret and payload:
//   jwt.sign({ id: user.id, name: user.name, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' })

import jwt from 'jsonwebtoken'
import { HttpError } from './errors.js'

export function requireAuth(req, res, next) {
  // The frontend sends:  Authorization: Bearer <token>
  const header = req.get('Authorization') || ''
  const [scheme, token] = header.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'You need to log in to do this'))
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    req.user = { id: payload.id, name: payload.name, email: payload.email }
    next()
  } catch {
    next(new HttpError(401, 'Your session has expired. Please log in again'))
  }
}
