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
// ---------------------------------------------------------------------------
// Create, edit and delete hikes (Tala)
// ---------------------------------------------------------------------------

// Reads and checks the hike fields sent by the form. Used by both POST and PUT.
// Throws a 400 error with a clear message if something is missing or invalid.
function readHikeBody(body = {}) {
  const trailId = String(body.trailId || '').trim()
  const title = String(body.title || '').trim()
  const date = String(body.date || '').trim()
  const startTime = String(body.startTime || '').trim()
  const meetingPoint = String(body.meetingPoint || '').trim()
  const guide = String(body.guide || '').trim()
  const description = String(body.description || '').trim()
  const durationHours = Number(body.durationHours)
  const spotsTotal = Number(body.spotsTotal)

  if (!trailId) throw new HttpError(400, 'Please choose a trail')
  if (!title) throw new HttpError(400, 'Title is required')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Date must look like 2026-12-25')
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(startTime)) throw new HttpError(400, 'Start time must look like 08:30')
  if (!meetingPoint) throw new HttpError(400, 'Meeting point is required')
  if (!guide) throw new HttpError(400, 'Guide name is required')
  if (!description) throw new HttpError(400, 'Description is required')
  if (!(durationHours > 0)) throw new HttpError(400, 'Duration must be more than 0 hours')
  if (!Number.isInteger(spotsTotal) || spotsTotal <= 0) {
    throw new HttpError(400, 'Number of spots must be a whole number above 0')
  }

  // whatToBring is a list of strings, e.g. ["2 litres of water", "Hiking boots"]
  let whatToBring = []
  if (body.whatToBring !== undefined && body.whatToBring !== null) {
    if (!Array.isArray(body.whatToBring)) throw new HttpError(400, 'What to bring must be a list')
    whatToBring = body.whatToBring.map((item) => String(item).trim()).filter(Boolean)
  }

  return { trailId, title, date, startTime, meetingPoint, guide, description, durationHours, spotsTotal, whatToBring }
}

// POST /api/group-hikes  (logged in) -> create a hike, returns it with status 201
router.post('/', requireAuth, async (req, res) => {
  const h = readHikeBody(req.body)

  // Check the trail exists, so we can give a friendly error instead of a database crash
  const trail = await query('SELECT id FROM trails WHERE id = $1', [h.trailId])
  if (trail.rows.length === 0) throw new HttpError(400, 'That trail does not exist')

  // The organizer ALWAYS comes from the login token, never from the request body.
  // Otherwise someone could create hikes in another person's name.
  const { rows } = await query(
    `INSERT INTO group_hikes
       (organizer_id, trail_id, title, date, start_time, meeting_point,
        duration_hours, guide, spots_total, description, what_to_bring)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      Number(req.user.id), h.trailId, h.title, h.date, h.startTime, h.meetingPoint,
      h.durationHours, h.guide, h.spotsTotal, h.description,
      JSON.stringify(h.whatToBring), // the column is JSONB, so we send it as JSON text
    ],
  )
  res.status(201).json(toHike(rows[0]))
})

// PUT /api/group-hikes/:id  (logged in, organizer only) -> edit a hike
router.put('/:id', requireAuth, async (req, res) => {
  const id = parseHikeId(req)

  const found = await query('SELECT * FROM group_hikes WHERE id = $1', [id])
  if (found.rows.length === 0) throw new HttpError(404, 'Group hike not found')
  const hike = found.rows[0]

  // 403 = "I know who you are, but you are not allowed to do this"
  if (Number(hike.organizer_id) !== Number(req.user.id)) {
    throw new HttpError(403, 'Only the organizer can edit this hike')
  }

  const h = readHikeBody(req.body)

  // Can't shrink the hike below the number of people who already joined
  if (h.spotsTotal < hike.spots_taken) {
    throw new HttpError(400, `${hike.spots_taken} people have already joined, so spots can't go below that`)
  }

  const trail = await query('SELECT id FROM trails WHERE id = $1', [h.trailId])
  if (trail.rows.length === 0) throw new HttpError(400, 'That trail does not exist')

  const { rows } = await query(
    `UPDATE group_hikes SET
       trail_id = $1, title = $2, date = $3, start_time = $4, meeting_point = $5,
       duration_hours = $6, guide = $7, spots_total = $8, description = $9, what_to_bring = $10
     WHERE id = $11
     RETURNING *`,
    [
      h.trailId, h.title, h.date, h.startTime, h.meetingPoint,
      h.durationHours, h.guide, h.spotsTotal, h.description,
      JSON.stringify(h.whatToBring), id,
    ],
  )
  res.json(toHike(rows[0]))
})

// DELETE /api/group-hikes/:id  (logged in, organizer only) -> delete a hike
router.delete('/:id', requireAuth, async (req, res) => {
  const id = parseHikeId(req)

  const found = await query('SELECT organizer_id FROM group_hikes WHERE id = $1', [id])
  if (found.rows.length === 0) throw new HttpError(404, 'Group hike not found')

  if (Number(found.rows[0].organizer_id) !== Number(req.user.id)) {
    throw new HttpError(403, 'Only the organizer can delete this hike')
  }

  // The members of the hike are removed automatically (ON DELETE CASCADE in schema.sql)
  await query('DELETE FROM group_hikes WHERE id = $1', [id])
  res.status(204).end() // 204 = success, nothing to send back
})
export default router
