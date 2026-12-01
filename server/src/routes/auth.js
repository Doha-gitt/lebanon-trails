// Register, log in, and "who am I" routes (Tala).

import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { query } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/errors.js'

const router = Router()

// The token holds { id, name, email }. The id is a string, as Doha asked.
export function makeToken(user) {
  return jwt.sign(
    { id: String(user.id), name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' },
  )
}

// What we send to the browser. Never include password_hash.
export function publicUser(user) {
  return { id: String(user.id), name: user.name, email: user.email }
}

// POST /api/auth/register -> creates an account and logs the user in
router.post('/register', async (req, res) => {
  const name = String(req.body?.name || '').trim()
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')

  if (!name || !email || !password) {
    throw new HttpError(400, 'Name, email and password are required')
  }
  if (!email.includes('@')) throw new HttpError(400, 'Please enter a valid email')
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters')

  const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [email])
  if (existing.rows.length > 0) throw new HttpError(409, 'Email already registered')

  // 10 = how much work bcrypt does. Higher is safer but slower.
  const passwordHash = await bcrypt.hash(password, 10)
  const { rows } = await query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING *',
    [name, email, passwordHash],
  )
  const user = rows[0]
  res.status(201).json({ token: makeToken(user), user: publicUser(user) })
})

// POST /api/auth/login -> checks the password and returns a token
router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')

  if (!email || !password) throw new HttpError(400, 'Email and password are required')

  const { rows } = await query('SELECT * FROM users WHERE LOWER(email) = $1', [email])
  const user = rows[0]

  // Same message for "no such email" and "wrong password", so nobody can
  // find out which emails have accounts.
  const ok = user && (await bcrypt.compare(password, user.password_hash))
  if (!ok) throw new HttpError(401, 'Invalid email or password')

  res.json({ token: makeToken(user), user: publicUser(user) })
})

// GET /api/auth/me (logged in) -> the current user, used to stay logged in after a refresh
router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [Number(req.user.id)])
  if (rows.length === 0) throw new HttpError(401, 'Account no longer exists')
  res.json(publicUser(rows[0]))
})

export default router