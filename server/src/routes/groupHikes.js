// Group hike routes (Doha): reading hikes, and joining / leaving them.
// Tala adds POST /, PUT /:id and DELETE /:id (create, edit, delete) to this file.
//
// Express 5 passes errors thrown in async handlers to the error middleware
// automatically, so the routes don't need try/catch.

import { Router } from 'express'
import { pool, query } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../middleware/errors.js'

const router = Router()

// Turns a database row (snake_case) into the JSON shape the frontend already
// uses in mockData.js (camelCase). Ids are sent as strings because the page
// URLs (/group-hikes/3) give them to React as strings.
export function toHike(row) {
  return {
    id: String(row.id),
    organizerId: String(row.organizer_id),
    trailId: row.trail_id,
    title: row.title,
    date: row.date,
    startTime: row.start_time,
    meetingPoint: row.meeting_point,
    durationHours: row.duration_hours,
    guide: row.guide,
    spotsTotal: row.spots_total,
    spotsTaken: row.spots_taken,
    description: row.description,
    whatToBring: row.what_to_bring,
  }
}

// Reads :id from the URL and checks it is a whole number.
// Anything else ('abc', 'hike-1') can't be a hike, so it's a 404.
export function parseHikeId(req) {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Group hike not found')
  return id
}

// GET /api/group-hikes            -> all hikes, soonest first
// GET /api/group-hikes?trailId=x  -> only the hikes on one trail
router.get('/', async (req, res) => {
  const { trailId } = req.query
  const { rows } = trailId
    ? await query('SELECT * FROM group_hikes WHERE trail_id = $1 ORDER BY date, start_time', [trailId])
    : await query('SELECT * FROM group_hikes ORDER BY date, start_time')
  res.json(rows.map(toHike))
})

// GET /api/group-hikes/joined  (logged in) -> ids of the hikes the user has joined
// Must come before '/:id', or Express would read 'joined' as a hike id.
router.get('/joined', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT hike_id FROM hike_members WHERE user_id = $1', [req.user.id])
  res.json(rows.map((row) => String(row.hike_id)))
})

// GET /api/group-hikes/:id -> one hike
router.get('/:id', async (req, res) => {
  const id = parseHikeId(req)
  const { rows } = await query('SELECT * FROM group_hikes WHERE id = $1', [id])
  if (rows.length === 0) throw new HttpError(404, 'Group hike not found')
  res.json(toHike(rows[0]))
})

// POST /api/group-hikes/:id/join  (logged in) -> join a hike, returns the updated hike
// Runs in a transaction so the member list and the spots count always match,
// even if two people take the last spot at the same moment.
router.post('/:id/join', requireAuth, async (req, res) => {
  const id = parseHikeId(req)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Lock the hike row until COMMIT so two joins can't both take the last spot
    const found = await client.query('SELECT * FROM group_hikes WHERE id = $1 FOR UPDATE', [id])
    if (found.rows.length === 0) throw new HttpError(404, 'Group hike not found')
    const hike = found.rows[0]

    const joined = await client.query(
      'INSERT INTO hike_members (user_id, hike_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING hike_id',
      [req.user.id, id],
    )
    if (joined.rows.length === 0) throw new HttpError(409, 'You have already joined this hike')
    if (hike.spots_taken >= hike.spots_total) throw new HttpError(409, 'This hike is full')

    const updated = await client.query(
      'UPDATE group_hikes SET spots_taken = spots_taken + 1 WHERE id = $1 RETURNING *',
      [id],
    )
    await client.query('COMMIT')
    res.status(201).json(toHike(updated.rows[0]))
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
})

// DELETE /api/group-hikes/:id/join  (logged in) -> leave a hike, returns the updated hike
router.delete('/:id/join', requireAuth, async (req, res) => {
  const id = parseHikeId(req)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const found = await client.query('SELECT id FROM group_hikes WHERE id = $1 FOR UPDATE', [id])
    if (found.rows.length === 0) throw new HttpError(404, 'Group hike not found')

    const left = await client.query(
      'DELETE FROM hike_members WHERE user_id = $1 AND hike_id = $2 RETURNING hike_id',
      [req.user.id, id],
    )
    if (left.rows.length === 0) throw new HttpError(409, 'You have not joined this hike')

    const updated = await client.query(
      'UPDATE group_hikes SET spots_taken = GREATEST(spots_taken - 1, 0) WHERE id = $1 RETURNING *',
      [id],
    )
    await client.query('COMMIT')
    res.json(toHike(updated.rows[0]))
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
})

export default router
