// Resets the database: recreates the tables from schema.sql, then loads the
// Phase 1 mock data (users, trails, group hikes) from src/data/mockData.js.
// Run from the server folder with:  npm run db:reset
// WARNING: this deletes everything already in the database.

import { readFile } from 'node:fs/promises'
import bcrypt from 'bcrypt'
import { pool } from '../src/db.js'
import { users, trails, groupHikes } from '../../src/data/mockData.js'

async function seed() {
  const client = await pool.connect()
  try {
    // 1. Recreate the tables
    const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
    await client.query(schema)

    await client.query('BEGIN')

    // 2. Users. The mock ids ('user-1') become database ids (1, 2, ...),
    //    so remember which is which to link each hike to its organizer.
    const userIdMap = {}
    for (const user of users) {
      const passwordHash = await bcrypt.hash(user.password, 10)
      const { rows } = await client.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
        [user.name, user.email.toLowerCase(), passwordHash],
      )
      userIdMap[user.id] = rows[0].id
    }

    // 3. Trails (their ids stay the same)
    for (const trail of trails) {
      await client.query(
        `INSERT INTO trails (id, name, region, difficulty, distance_km, description, cover, photos)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          trail.id,
          trail.name,
          trail.region,
          trail.difficulty,
          trail.distanceKm,
          trail.description,
          JSON.stringify(trail.cover),
          JSON.stringify(trail.photos),
        ],
      )
    }

    // 4. Group hikes
    for (const hike of groupHikes) {
      await client.query(
        `INSERT INTO group_hikes (organizer_id, trail_id, title, date, start_time, meeting_point,
           duration_hours, guide, spots_total, spots_taken, description, what_to_bring)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          userIdMap[hike.organizerId],
          hike.trailId,
          hike.title,
          hike.date,
          hike.startTime,
          hike.meetingPoint,
          hike.durationHours,
          hike.guide,
          hike.spotsTotal,
          hike.spotsTaken,
          hike.description,
          JSON.stringify(hike.whatToBring),
        ],
      )
    }

    await client.query('COMMIT')
    console.log(`Seeded ${users.length} users, ${trails.length} trails, ${groupHikes.length} group hikes.`)
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Seeding failed:', err.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

seed()
