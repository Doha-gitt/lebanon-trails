// Account routes: a logged-in user can update or delete their own account.
// (Registering and logging in are in auth.js.)
//
//   PUT    /api/users/me -> change your name, email and/or password
//   DELETE /api/users/me -> delete your account
//
// There is no :id in the URL: the account is always the one in the login
// token, so nobody can change or delete someone else's account.

import { Router } from 'express'
import bcrypt from 'bcrypt'
import { pool, query } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/errors.js'
import { publicUser } from './auth.js'

const router = Router()

// PUT /api/users/me (logged in) -> update your account, returns the updated user
// Send only the fields to change, e.g. { "name": "Sarah G." }.
router.put('/me', requireAuth, async (req, res) => {
  const body = req.body || {}
  const changes = {}

  if (body.name !== undefined) {
    const name = String(body.name).trim()
    if (!name) throw new HttpError(400, 'Name cannot be empty')
    if (name.length > 100) throw new HttpError(400, 'Name must be 100 characters or fewer')
    changes.name = name
  }

  if (body.email !== undefined) {
    // Same rules as register: stored in lower case, must look like an email
    const email = String(body.email).trim().toLowerCase()
    if (!email.includes('@') || email.length > 255) throw new HttpError(400, 'Please enter a valid email')
    const taken = await query('SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2', [email, req.user.id])
    if (taken.rows.length > 0) throw new HttpError(409, 'Email already registered')
    changes.email = email
  }

  if (body.password !== undefined) {
    const password = String(body.password)
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')
    // Never store the password itself, only its bcrypt hash
    changes.password_hash = await bcrypt.hash(password, 10)
  }

  const fields = Object.keys(changes)
  if (fields.length === 0) throw new HttpError(400, 'Send at least one of name, email or password')

  // Build "name = $2, email = $3" from the fields that were sent. The column
  // names come from our own code above, never from the request.
  const setList = fields.map((field, i) => `${field} = $${i + 2}`).join(', ')
  const { rows } = await query(
    `UPDATE users SET ${setList} WHERE id = $1 RETURNING *`,
    [req.user.id, ...fields.map((field) => changes[field])],
  )
  if (rows.length === 0) throw new HttpError(401, 'Account no longer exists')
  res.json(publicUser(rows[0]))
})

// DELETE /api/users/me (logged in) -> delete your account (no body in the reply)
// The database removes the hikes you organized and your hike memberships
// (ON DELETE CASCADE). Before that, every hike you joined gets its spot back,
// so the "spots left" counts stay correct. A transaction makes it all-or-nothing.
router.delete('/me', requireAuth, async (req, res) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      `UPDATE group_hikes SET spots_taken = GREATEST(spots_taken - 1, 0)
        WHERE id IN (SELECT hike_id FROM hike_members WHERE user_id = $1)`,
      [req.user.id],
    )
    const deleted = await client.query('DELETE FROM users WHERE id = $1 RETURNING id', [req.user.id])
    if (deleted.rows.length === 0) throw new HttpError(401, 'Account no longer exists')
    await client.query('COMMIT')
    res.status(204).end()
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
})

export default router
