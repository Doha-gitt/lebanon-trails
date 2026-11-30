// Group hike routes: reading hikes, joining / leaving them, and organizing,
// editing and deleting them (only the organizer may edit or delete a hike).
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

// Today's date in Lebanon as 'YYYY-MM-DD' (the server itself may run in
// another time zone, e.g. UTC on Render). 'en-CA' formats dates as YYYY-MM-DD.
function todayInLebanon() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Beirut' })
}

// Reads a required text field: must be a non-empty string, at most `max` characters.
function requiredText(body, field, label, max) {
  const value = typeof body[field] === 'string' ? body[field].trim() : ''
  if (!value) throw new HttpError(400, `${label} is required`)
  if (value.length > max) throw new HttpError(400, `${label} must be ${max} characters or fewer`)
  return value
}

// Checks the body of POST / and PUT /:id and returns the clean values.
// Same rules as the Organize/Edit form (src/pages/HikeForm.jsx), so someone
// calling the API directly (e.g. from Swagger) can't save a broken hike.
// The column limits (150, 200, 100 characters) come from db/schema.sql.
// `currentDate` is the hike's saved date when editing: a hike whose date has
// passed can still be edited, as long as the date is left unchanged.
export function validateHike(body = {}, currentDate = null) {
  const trailId = requiredText(body, 'trailId', 'Trail', 60)
  const title = requiredText(body, 'title', 'Title', 150)
  const meetingPoint = requiredText(body, 'meetingPoint', 'Meeting point', 200)
  const guide = requiredText(body, 'guide', 'Guide', 100)
  const description = requiredText(body, 'description', 'Description', 2000)

  // Date: a real calendar date, not in the past
  const date = typeof body.date === 'string' ? body.date : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new HttpError(400, 'Date must be a valid date (YYYY-MM-DD)')
  }
  if (date < todayInLebanon() && date !== currentDate) {
    throw new HttpError(400, 'Hike date cannot be in the past')
  }

  // Start time: 24-hour HH:MM
  const startTime = typeof body.startTime === 'string' ? body.startTime : ''
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    throw new HttpError(400, 'Start time must be in 24-hour HH:MM format')
  }

  const durationHours = Number(body.durationHours)
  if (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > 24) {
    throw new HttpError(400, 'Duration must be more than 0 and at most 24 hours')
  }

  const spotsTotal = Number(body.spotsTotal)
  if (!Number.isInteger(spotsTotal) || spotsTotal < 1 || spotsTotal > 500) {
    throw new HttpError(400, 'Number of spots must be a whole number from 1 to 500')
  }

  // What to bring: optional list of short texts (empty lines are dropped)
  const list = body.whatToBring ?? []
  if (!Array.isArray(list) || list.some((item) => typeof item !== 'string')) {
    throw new HttpError(400, 'What to bring must be a list of texts')
  }
  const whatToBring = list.map((item) => item.trim()).filter(Boolean)

  return { trailId, title, date, startTime, meetingPoint, durationHours, guide, spotsTotal, description, whatToBring }
}

// A hike must take place on a trail that exists. Without this check the
// database would reject the row and the user would see a vague 500 error.
async function checkTrailExists(trailId) {
  const { rows } = await query('SELECT 1 FROM trails WHERE id = $1', [trailId])
  if (rows.length === 0) throw new HttpError(400, 'Trail not found')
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

// POST /api/group-hikes  (logged in) -> organize a new hike, returns it
// The organizer is always the logged-in user (taken from the token, never
// from the request body), and nobody has joined yet (spots_taken = 0).
router.post('/', requireAuth, async (req, res) => {
  const hike = validateHike(req.body)
  await checkTrailExists(hike.trailId)

  const { rows } = await query(
    `INSERT INTO group_hikes
       (organizer_id, trail_id, title, date, start_time, meeting_point,
        duration_hours, guide, spots_total, description, what_to_bring)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      req.user.id, hike.trailId, hike.title, hike.date, hike.startTime, hike.meetingPoint,
      hike.durationHours, hike.guide, hike.spotsTotal, hike.description, JSON.stringify(hike.whatToBring),
    ],
  )
  res.status(201).json(toHike(rows[0]))
})

// PUT /api/group-hikes/:id  (logged in, organizer only) -> edit a hike, returns it
// The organizer and the number of spots taken can't be changed here.
// Runs in a transaction with the hike row locked, so nobody can join between
// the "enough spots?" check and the update.
router.put('/:id', requireAuth, async (req, res) => {
  const id = parseHikeId(req)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const found = await client.query('SELECT * FROM group_hikes WHERE id = $1 FOR UPDATE', [id])
    if (found.rows.length === 0) throw new HttpError(404, 'Group hike not found')
    const current = found.rows[0]

    // Authorization: only the user who organized the hike may edit it
    if (String(current.organizer_id) !== String(req.user.id)) {
      throw new HttpError(403, 'Only the organizer can edit this hike')
    }

    // Checked after the hike is loaded, so its saved date can be kept even if it has passed
    const hike = validateHike(req.body, current.date)
    if (hike.spotsTotal < current.spots_taken) {
      throw new HttpError(
        400,
        `${current.spots_taken} people have already joined, so there must be at least ${current.spots_taken} spots`,
      )
    }
    await checkTrailExists(hike.trailId)

    const updated = await client.query(
      `UPDATE group_hikes
          SET trail_id = $2, title = $3, date = $4, start_time = $5, meeting_point = $6,
              duration_hours = $7, guide = $8, spots_total = $9, description = $10, what_to_bring = $11
        WHERE id = $1
        RETURNING *`,
      [
        id, hike.trailId, hike.title, hike.date, hike.startTime, hike.meetingPoint,
        hike.durationHours, hike.guide, hike.spotsTotal, hike.description, JSON.stringify(hike.whatToBring),
      ],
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

// DELETE /api/group-hikes/:id  (logged in, organizer only) -> delete a hike
// The people who joined it are removed too (ON DELETE CASCADE in schema.sql).
router.delete('/:id', requireAuth, async (req, res) => {
  const id = parseHikeId(req)
  const { rows } = await query('SELECT organizer_id FROM group_hikes WHERE id = $1', [id])
  if (rows.length === 0) throw new HttpError(404, 'Group hike not found')

  // Authorization: only the user who organized the hike may delete it
  if (String(rows[0].organizer_id) !== String(req.user.id)) {
    throw new HttpError(403, 'Only the organizer can delete this hike')
  }

  await query('DELETE FROM group_hikes WHERE id = $1', [id])
  res.status(204).end()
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
