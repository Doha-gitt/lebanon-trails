-- Lebanon Trails database schema (PostgreSQL)
-- WARNING: running this file deletes all existing data and recreates the tables.

DROP TABLE IF EXISTS hike_members CASCADE;
DROP TABLE IF EXISTS group_hikes CASCADE;
DROP TABLE IF EXISTS trails CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- People who can log in. Passwords are stored only as bcrypt hashes.
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Trails. The id is a readable slug ('aakoura') because it is used in page
-- URLs and in the photo folder names (public/images/trails/<id>/).
CREATE TABLE trails (
  id          VARCHAR(60)  PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  region      VARCHAR(60)  NOT NULL,
  difficulty  VARCHAR(10)  NOT NULL CHECK (difficulty IN ('Easy', 'Moderate', 'Hard')),
  distance_km NUMERIC(5,1) NOT NULL CHECK (distance_km > 0),
  description TEXT         NOT NULL,
  cover       JSONB        NOT NULL,              -- { "src": "...", "alt": "..." }
  photos      JSONB        NOT NULL DEFAULT '[]'  -- [{ "src": "...", "alt": "..." }, ...]
);

-- Group hikes. Each hike belongs to the user who organized it and takes place on one trail.
CREATE TABLE group_hikes (
  id             SERIAL PRIMARY KEY,
  organizer_id   INTEGER      NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  trail_id       VARCHAR(60)  NOT NULL REFERENCES trails(id) ON DELETE CASCADE,
  title          VARCHAR(150) NOT NULL,
  date           DATE         NOT NULL,
  start_time     TIME         NOT NULL,
  meeting_point  VARCHAR(200) NOT NULL,
  duration_hours NUMERIC(4,1) NOT NULL CHECK (duration_hours > 0),
  guide          VARCHAR(100) NOT NULL,
  spots_total    INTEGER      NOT NULL CHECK (spots_total > 0),
  spots_taken    INTEGER      NOT NULL DEFAULT 0,
  description    TEXT         NOT NULL,
  what_to_bring  JSONB        NOT NULL DEFAULT '[]',   -- ["2 litres of water", ...]
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CHECK (spots_taken BETWEEN 0 AND spots_total)
);

CREATE INDEX group_hikes_trail_idx ON group_hikes (trail_id);
CREATE INDEX group_hikes_organizer_idx ON group_hikes (organizer_id);

-- Which users joined which hikes (many-to-many). The primary key stops
-- a user from joining the same hike twice.
CREATE TABLE hike_members (
  user_id   INTEGER     NOT NULL REFERENCES users(id)       ON DELETE CASCADE,
  hike_id   INTEGER     NOT NULL REFERENCES group_hikes(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, hike_id)
);
