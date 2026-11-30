// Builds the Express app: middleware first, then the routes, then error handling.

import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import swaggerUi from 'swagger-ui-express'
import groupHikesRouter from './routes/groupHikes.js'
import trailsRouter from './routes/trails.js'
import swaggerSpec from './swagger.js'
import { notFound, errorHandler } from './middleware/errors.js'
import authRoutes from './routes/auth.js'
const app = express()

// --- Middleware -------------------------------------------------------------

// CORS: only the frontend address(es) in CLIENT_URL may call the API from a browser.
// On Render, CLIENT_URL lists the live site and local dev, separated by commas:
//   CLIENT_URL=https://lebanon-trails-team.surge.sh,http://localhost:5173
// A trailing slash is removed, because browsers send the origin without one.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/$/, ''))
  .filter(Boolean)
app.use(cors({ origin: allowedOrigins }))

// Parse JSON request bodies into req.body
app.use(express.json())

// Log every request:  GET /api/group-hikes 200 12.3 ms
app.use(morgan('dev'))

// --- Routes -----------------------------------------------------------------

// Quick check that the API is up (useful after deploying)
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

app.use('/api/group-hikes', groupHikesRouter)
app.use('/api/trails', trailsRouter)

// API documentation: an interactive page at /api-docs where every endpoint can
// be tried, and the same description as JSON at /api-docs.json
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec))
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'Lebanon Trails API' }))

// Tala:  app.use('/api/auth', authRouter)  and  app.use('/api/users', usersRouter)
app.use('/api/auth', authRoutes)
// --- Errors (must stay last) ------------------------------------------------

app.use(notFound)
app.use(errorHandler)

export default app
