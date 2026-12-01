// Update and delete the logged-in user's own account (Tala).

import { Router } from 'express'
import bcrypt from 'bcrypt'
import { query } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/errors.js'
import { makeToken, publicUser } from './auth.js'

const router = Router()

// PUT /api/users/me (logged in) -> change name, email and/or password
router.put('/me', requireAuth, async (req, res) => {
  const id = Number(req.user.id)
  const found = await query('SELECT * FROM users WHERE id = $1', [id])
  if (found.rows.length === 0) throw new HttpError(404, 'User not found')
  const current = found.rows[0]

  // Fields that were not sent keep their current value
  const name = req.body?.name === undefined ? current.name : String(req.body.name).trim()
  const email =
    req.body?.email === undefined ? current.email : String(req.body.email).trim().toLowerCase()
  const password = req.body?.password ? String(req.body.password) : null

  if (!name) throw new HttpError(400, 'Name cannot be empty')
  if (!email.includes('@')) throw new HttpError(400, 'Please enter a valid email')
  if (password !== null && password.length < 6) {
    throw new HttpError(400, 'Password must be at least 6 characters')
  }

  // The email must not belong to a different user
  const taken = await query('SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2', [email, id])
  if (taken.rows.length > 0) throw new HttpError(409, 'Email already registered')

  const passwordHash = password ? await bcrypt.hash(password, 10) : current.password_hash
  const { rows } = await query(
    'UPDATE users SET name = $1, email = $2, password_hash = $3 WHERE id = $4 RETURNING *',
    [name, email, passwordHash, id],
  )
  const user = rows[0]
  // New token, because the name/email stored inside the old one are now out of date
  res.json({ token: makeToken(user), user: publicUser(user) })
})

// DELETE /api/users/me (logged in) -> delete the account.
// The user's hikes and memberships are removed automatically (ON DELETE CASCADE).
router.delete('/me', requireAuth, async (req, res) => {
  await query('DELETE FROM users WHERE id = $1', [Number(req.user.id)])
  res.status(204).end()
})

export default router