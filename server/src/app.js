// Builds the Express app: middleware first, then the routes, then error handling.

import express from 'express'
import cors from 'cors'
import morgan from 'morgan'
import groupHikesRouter from './routes/groupHikes.js'
import { notFound, errorHandler } from './middleware/errors.js'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
const app = express()

// --- Middleware -------------------------------------------------------------

// Only the frontend address(es) in CLIENT_URL may call the API from a browser
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((url) => url.trim())
app.use(cors({ origin: allowedOrigins }))

// Parse JSON request bodies into req.body
app.use(express.json())

// Log every request:  GET /api/group-hikes 200 12.3 ms
app.use(morgan('dev'))

// --- Routes -----------------------------------------------------------------

// Quick check that the API is up (useful after deploying)
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

app.use('/api/group-hikes', groupHikesRouter)

// Sarah: app.use('/api/trails', trailsRouter)      and Swagger at /api-docs
// Tala:  app.use('/api/auth', authRouter)  and  app.use('/api/users', usersRouter)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
// --- Errors (must stay last) ------------------------------------------------

app.use(notFound)
app.use(errorHandler)

export default app
