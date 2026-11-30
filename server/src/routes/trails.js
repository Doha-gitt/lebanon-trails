// Trail routes (Sarah): reading trails, with search, filters and sorting.
//
//   GET /api/trails                 -> all trails, A to Z
//   GET /api/trails?search=ch       -> trails whose name or region has a word starting with "ch"
//   GET /api/trails?region=Chouf    -> only trails in one region
//   GET /api/trails?difficulty=Easy -> only Easy (or Moderate, Hard) trails
//   GET /api/trails?length=short    -> short (under 5 km), medium (5 to 8 km) or long (over 8 km)
//   GET /api/trails?sort=shortest   -> name (default), shortest or longest
//   GET /api/trails/:id             -> one trail, e.g. /api/trails/barouk
//
// The parameters can be combined: /api/trails?region=Keserwan&difficulty=Moderate&sort=longest
//
// Express 5 passes errors thrown in async handlers to the error middleware
// automatically, so the routes don't need try/catch.

import { Router } from 'express'
import { query } from '../db.js'
import { HttpError } from '../middleware/errors.js'

const router = Router()

// Allowed values for the query parameters. Anything else gets a clear 400 error.
const DIFFICULTIES = ['Easy', 'Moderate', 'Hard']
const LENGTHS = {
  short: 'distance_km < 5',
  medium: 'distance_km BETWEEN 5 AND 8',
  long: 'distance_km > 8',
}
const SORTS = {
  name: 'name ASC',
  shortest: 'distance_km ASC, name ASC',
  longest: 'distance_km DESC, name ASC',
}

// Turns a database row (snake_case) into the JSON shape the frontend already
// uses in mockData.js (camelCase), so the pages barely change.
export function toTrail(row) {
  return {
    id: row.id,
    name: row.name,
    region: row.region,
    difficulty: row.difficulty,
    distanceKm: row.distance_km,
    description: row.description,
    cover: row.cover,
    photos: row.photos,
  }
}

// Reads one text query parameter. Returns '' when it is missing.
// ?region=a&region=b gives an array in Express, which we treat as a bad request.
function textParam(req, name) {
  const value = req.query[name]
  if (value === undefined) return ''
  if (typeof value !== 'string') throw new HttpError(400, `"${name}" must be given only once`)
  return value.trim()
}

// In LIKE patterns, % and _ are wildcards. Put a backslash before them (and
// before backslashes) so a search for "50%" looks for the real text "50%".
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`)
}

// GET /api/trails -> list of trails, filtered and sorted by the query parameters
router.get('/', async (req, res) => {
  const search = textParam(req, 'search').toLowerCase()
  const region = textParam(req, 'region')
  // Accept any capitalisation (hard, HARD) and use the stored form (Hard)
  const difficultyText = textParam(req, 'difficulty').toLowerCase()
  const difficulty = DIFFICULTIES.find((level) => level.toLowerCase() === difficultyText) || difficultyText
  const length = textParam(req, 'length').toLowerCase()
  const sort = textParam(req, 'sort').toLowerCase() || 'name'

  // Check the values before touching the database
  if (search.length > 50) throw new HttpError(400, 'Search text must be 50 characters or fewer')
  if (difficulty && !DIFFICULTIES.includes(difficulty)) {
    throw new HttpError(400, 'difficulty must be Easy, Moderate or Hard')
  }
  if (length && !LENGTHS[length]) throw new HttpError(400, 'length must be short, medium or long')
  if (!SORTS[sort]) throw new HttpError(400, 'sort must be name, shortest or longest')

  // Build the WHERE part step by step. Values always go in as $1, $2, ...
  // (never pasted into the SQL text), which protects against SQL injection.
  const conditions = []
  const values = []

  if (search) {
    // Same rule as the search box on the Trail List page: a word in the name
    // or region must START with the text. "s" finds "Jbaa South", "h" does not find "Chouf".
    values.push(escapeLike(search))
    const n = values.length
    conditions.push(
      `(LOWER(name || ' ' || region) LIKE $${n} || '%' OR LOWER(name || ' ' || region) LIKE '% ' || $${n} || '%')`,
    )
  }
  if (region) {
    values.push(region)
    conditions.push(`LOWER(region) = LOWER($${values.length})`)
  }
  if (difficulty) {
    values.push(difficulty)
    conditions.push(`difficulty = $${values.length}`)
  }
  if (length) {
    // Safe to put in the SQL text: it comes from our own LENGTHS list, not from the user
    conditions.push(LENGTHS[length])
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const { rows } = await query(`SELECT * FROM trails ${where} ORDER BY ${SORTS[sort]}`, values)
  res.json(rows.map(toTrail))
})

// GET /api/trails/:id -> one trail, or 404 if there is no trail with that id
router.get('/:id', async (req, res) => {
  const { rows } = await query('SELECT * FROM trails WHERE id = $1', [req.params.id])
  if (rows.length === 0) throw new HttpError(404, 'Trail not found')
  res.json(toTrail(rows[0]))
})

export default router
