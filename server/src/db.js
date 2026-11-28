// One shared connection pool to the PostgreSQL database.
// Every route imports `pool` (or `query`) from here.

import pg from 'pg'

// Return DATE columns as plain 'YYYY-MM-DD' text instead of JavaScript Date
// objects, so dates never shift by a day because of time zones.
pg.types.setTypeParser(1082, (value) => value)
// Return TIME columns as 'HH:MM' (drop the seconds), the format the frontend uses.
pg.types.setTypeParser(1083, (value) => value.slice(0, 5))
// Return NUMERIC columns (distance, duration) as numbers instead of strings.
pg.types.setTypeParser(1700, (value) => Number(value))

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Copy server/.env.example to server/.env and fill it in.')
}

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // Hosted databases (Neon, Render) require SSL; a local database usually doesn't.
  ssl: process.env.DATABASE_URL.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
})

// Shortcut for one-off queries: const { rows } = await query('SELECT ...', [params])
export function query(text, params) {
  return pool.query(text, params)
}
