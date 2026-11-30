// Swagger / OpenAPI description of the whole API (Sarah).
// app.js serves it as an interactive page at /api-docs, where every endpoint
// can be read and tried ("Try it out"), and as raw JSON at /api-docs.json.
//
// The description lives in this separate file (one of the two options in the
// lecture) so it never clashes with the route files the others are editing.
// When a route changes, update its entry under `paths` below.

// Reusable pieces --------------------------------------------------------------

// A JSON response that uses one of the schemas below
const json = (schema) => ({ 'application/json': { schema } })
const ref = (name) => ({ $ref: `#/components/schemas/${name}` })

// Error responses all look like { "error": "message" } (see middleware/errors.js)
const error = (description, example) => ({
  description,
  content: { 'application/json': { schema: ref('Error'), example: { error: example } } },
})

// Endpoints marked with this need the "Authorize" button (a JWT from login)
const loggedIn = [{ bearerAuth: [] }]

// The :id of a group hike in the URL
const hikeIdParam = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'Group hike id (a whole number)',
  schema: { type: 'string', example: '1' },
}

// The specification ------------------------------------------------------------

const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Lebanon Trails API',
    version: '1.0.0',
    description:
      'REST API for Lebanon Trails & Group Hikes (CSC443). Browse trails, read and join group hikes, ' +
      'and organize your own hikes.\n\n' +
      '**Logging in:** call `POST /api/auth/login` (or register), copy the `token` from the response, ' +
      'click **Authorize** and paste it. Endpoints with a lock then send it for you.\n\n' +
      'Every error has the same shape: `{ "error": "message" }`.',
  },
  // '/' = the same server this page is loaded from, so it works locally and on Render
  servers: [{ url: '/', description: 'This server' }],
  tags: [
    { name: 'Health', description: 'Check that the API is running' },
    { name: 'Auth', description: 'Register, log in, and get the logged-in user' },
    { name: 'Users', description: 'Edit or delete your own account' },
    { name: 'Trails', description: 'Trails, with search, filters and sorting (public)' },
    { name: 'Group hikes', description: 'Read, organize, edit, delete, join and leave group hikes' },
  ],

  paths: {
    // ---------------------------------------------------------------- Health
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Check that the API is up',
        responses: {
          200: { description: 'The API is running', content: json({ type: 'object', example: { status: 'ok' } }) },
        },
      },
    },

    // ---------------------------------------------------------------- Auth
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create an account (and log in)',
        description: 'The password is hashed with bcrypt before it is saved. Returns a JWT, like login.',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['name', 'email', 'password'],
            properties: {
              name: { type: 'string', example: 'Sarah' },
              email: { type: 'string', format: 'email', example: 'sarah@example.com' },
              password: { type: 'string', minLength: 6, example: 'secret123' },
            },
          }),
        },
        responses: {
          201: { description: 'Account created', content: json(ref('AuthResponse')) },
          400: error('A field is missing or invalid', 'Password must be at least 6 characters'),
          409: error('The email is already used', 'Email already registered'),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in and get a JWT',
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email', example: 'sarah@example.com' },
              password: { type: 'string', example: 'secret123' },
            },
          }),
        },
        responses: {
          200: { description: 'Logged in', content: json(ref('AuthResponse')) },
          400: error('Email or password missing', 'Email and password are required'),
          401: error('Wrong email or password', 'Invalid email or password'),
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get the logged-in user',
        description: 'Used by the website to stay logged in after a page refresh.',
        security: loggedIn,
        responses: {
          200: { description: 'The user the token belongs to', content: json(ref('User')) },
          401: error('No token, or the token is invalid or expired', 'You need to log in to do this'),
        },
      },
    },

    // ---------------------------------------------------------------- Users
    '/api/users/me': {
      put: {
        tags: ['Users'],
        summary: 'Update your own account',
        description: 'Send only the fields to change. A new password is hashed with bcrypt.',
        security: loggedIn,
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            properties: {
              name: { type: 'string', example: 'Sarah G.' },
              email: { type: 'string', format: 'email', example: 'sarah.g@example.com' },
              password: { type: 'string', minLength: 6, example: 'newSecret123' },
            },
          }),
        },
        responses: {
          200: { description: 'The updated user', content: json(ref('User')) },
          400: error('A field is invalid', 'Please enter a valid email'),
          401: error('Not logged in', 'You need to log in to do this'),
          409: error('The new email is already used', 'Email already registered'),
        },
      },
      delete: {
        tags: ['Users'],
        summary: 'Delete your own account',
        description: 'Also deletes the hikes you organized and your hike memberships.',
        security: loggedIn,
        responses: {
          204: { description: 'Account deleted (no body)' },
          401: error('Not logged in', 'You need to log in to do this'),
        },
      },
    },

    // ---------------------------------------------------------------- Trails
    '/api/trails': {
      get: {
        tags: ['Trails'],
        summary: 'List trails (search, filter, sort)',
        description:
          'All parameters are optional and can be combined, e.g. ' +
          '`/api/trails?region=Keserwan&difficulty=Moderate&sort=longest`. ' +
          'No matches is not an error: the result is an empty list `[]`.',
        parameters: [
          {
            name: 'search',
            in: 'query',
            description:
              'A word in the trail name or region must start with this text (not case sensitive). ' +
              '"s" finds Sirjbeil and Jbaa South; "chouf" finds the 3 Chouf trails. Max 50 characters.',
            schema: { type: 'string', maxLength: 50 },
          },
          {
            name: 'region',
            in: 'query',
            description: 'Exact region name (not case sensitive)',
            schema: { type: 'string' },
          },
          {
            name: 'difficulty',
            in: 'query',
            schema: { type: 'string', enum: ['Easy', 'Moderate', 'Hard'] },
          },
          {
            name: 'length',
            in: 'query',
            description: 'short = under 5 km, medium = 5 to 8 km, long = over 8 km',
            schema: { type: 'string', enum: ['short', 'medium', 'long'] },
          },
          {
            name: 'sort',
            in: 'query',
            description: 'name = A to Z (default), shortest or longest first',
            schema: { type: 'string', enum: ['name', 'shortest', 'longest'], default: 'name' },
          },
        ],
        responses: {
          200: { description: 'The matching trails', content: json({ type: 'array', items: ref('Trail') }) },
          400: error('A parameter has a value that is not allowed', 'difficulty must be Easy, Moderate or Hard'),
        },
      },
    },
    '/api/trails/{id}': {
      get: {
        tags: ['Trails'],
        summary: 'Get one trail',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'The trail id (a readable slug)',
            schema: { type: 'string', example: 'barouk' },
          },
        ],
        responses: {
          200: { description: 'The trail', content: json(ref('Trail')) },
          404: error('No trail with this id', 'Trail not found'),
        },
      },
    },

    // ---------------------------------------------------------------- Group hikes
    '/api/group-hikes': {
      get: {
        tags: ['Group hikes'],
        summary: 'List group hikes (soonest first)',
        parameters: [
          {
            name: 'trailId',
            in: 'query',
            description: 'Only the hikes on this trail',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'The hikes', content: json({ type: 'array', items: ref('GroupHike') }) },
        },
      },
      post: {
        tags: ['Group hikes'],
        summary: 'Organize a new group hike',
        description: 'The logged-in user becomes the organizer (the only one who can edit or delete it).',
        security: loggedIn,
        requestBody: { required: true, content: json(ref('GroupHikeInput')) },
        responses: {
          201: { description: 'The new hike', content: json(ref('GroupHike')) },
          400: error('A field is missing or invalid', 'Title is required'),
          401: error('Not logged in', 'You need to log in to do this'),
        },
      },
    },
    '/api/group-hikes/joined': {
      get: {
        tags: ['Group hikes'],
        summary: 'Ids of the hikes you have joined',
        security: loggedIn,
        responses: {
          200: {
            description: 'Hike ids',
            content: json({ type: 'array', items: { type: 'string' }, example: ['1', '4'] }),
          },
          401: error('Not logged in', 'You need to log in to do this'),
        },
      },
    },
    '/api/group-hikes/{id}': {
      get: {
        tags: ['Group hikes'],
        summary: 'Get one group hike',
        parameters: [hikeIdParam],
        responses: {
          200: { description: 'The hike', content: json(ref('GroupHike')) },
          404: error('No hike with this id', 'Group hike not found'),
        },
      },
      put: {
        tags: ['Group hikes'],
        summary: 'Edit a group hike (organizer only)',
        security: loggedIn,
        parameters: [hikeIdParam],
        requestBody: { required: true, content: json(ref('GroupHikeInput')) },
        responses: {
          200: { description: 'The updated hike', content: json(ref('GroupHike')) },
          400: error('A field is missing or invalid', 'Title is required'),
          401: error('Not logged in', 'You need to log in to do this'),
          403: error('You are not the organizer of this hike', 'Only the organizer can edit this hike'),
          404: error('No hike with this id', 'Group hike not found'),
        },
      },
      delete: {
        tags: ['Group hikes'],
        summary: 'Delete a group hike (organizer only)',
        security: loggedIn,
        parameters: [hikeIdParam],
        responses: {
          204: { description: 'Hike deleted (no body)' },
          401: error('Not logged in', 'You need to log in to do this'),
          403: error('You are not the organizer of this hike', 'Only the organizer can delete this hike'),
          404: error('No hike with this id', 'Group hike not found'),
        },
      },
    },
    '/api/group-hikes/{id}/join': {
      post: {
        tags: ['Group hikes'],
        summary: 'Join a group hike',
        description: 'Takes one spot. Returns the hike with the new spot count.',
        security: loggedIn,
        parameters: [hikeIdParam],
        responses: {
          201: { description: 'Joined', content: json(ref('GroupHike')) },
          401: error('Not logged in', 'You need to log in to do this'),
          404: error('No hike with this id', 'Group hike not found'),
          409: error('Already joined, or the hike is full', 'This hike is full'),
        },
      },
      delete: {
        tags: ['Group hikes'],
        summary: 'Leave a group hike',
        description: 'Frees your spot. Returns the hike with the new spot count.',
        security: loggedIn,
        parameters: [hikeIdParam],
        responses: {
          200: { description: 'Left the hike', content: json(ref('GroupHike')) },
          401: error('Not logged in', 'You need to log in to do this'),
          404: error('No hike with this id', 'Group hike not found'),
          409: error('You had not joined this hike', 'You have not joined this hike'),
        },
      },
    },
  },

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste the token from login or register (without the word Bearer)',
      },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: { error: { type: 'string' } },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', example: '1' },
          name: { type: 'string', example: 'Sarah' },
          email: { type: 'string', example: 'sarah@example.com' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string', description: 'JWT, valid for 7 days', example: 'eyJhbGciOiJIUzI1NiIs...' },
          user: ref('User'),
        },
      },
      Photo: {
        type: 'object',
        properties: {
          src: { type: 'string', example: '/images/trails/barouk/1.jpg' },
          alt: { type: 'string', example: 'Golden grass meadow below a cedar-covered hill' },
        },
      },
      Trail: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'barouk' },
          name: { type: 'string', example: 'Barouk' },
          region: { type: 'string', example: 'Chouf' },
          difficulty: { type: 'string', enum: ['Easy', 'Moderate', 'Hard'], example: 'Moderate' },
          distanceKm: { type: 'number', example: 9 },
          description: {
            type: 'string',
            example: 'Cedar forest that turns from golden meadows in summer to deep snow in winter.',
          },
          cover: ref('Photo'),
          photos: { type: 'array', items: ref('Photo') },
        },
      },
      GroupHikeInput: {
        type: 'object',
        required: [
          'trailId', 'title', 'date', 'startTime', 'meetingPoint',
          'durationHours', 'guide', 'spotsTotal', 'description',
        ],
        properties: {
          trailId: { type: 'string', maxLength: 60, example: 'barouk', description: 'Must be an existing trail id' },
          title: { type: 'string', maxLength: 150, example: 'Snowshoeing in the Barouk cedars' },
          date: {
            type: 'string',
            format: 'date',
            example: '2026-12-20',
            description: 'Not in the past (Lebanon time). When editing, a past date may be kept unchanged.',
          },
          startTime: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$', example: '08:00', description: '24-hour HH:MM' },
          meetingPoint: { type: 'string', maxLength: 200, example: 'Barouk cedar reserve entrance' },
          durationHours: { type: 'number', minimum: 0, exclusiveMinimum: true, maximum: 24, example: 5 },
          guide: { type: 'string', maxLength: 100, example: 'Rami' },
          spotsTotal: {
            type: 'integer',
            minimum: 1,
            maximum: 500,
            example: 20,
            description: 'When editing, at least the number of people who already joined',
          },
          description: { type: 'string', maxLength: 2000, example: 'A slow snowshoe walk to the frozen lake.' },
          whatToBring: {
            type: 'array',
            items: { type: 'string' },
            example: ['Waterproof boots', 'Warm layers'],
            description: 'Optional. Empty items are removed.',
          },
        },
      },
      GroupHike: {
        allOf: [
          ref('GroupHikeInput'),
          {
            type: 'object',
            properties: {
              id: { type: 'string', example: '3' },
              organizerId: { type: 'string', example: '1', description: 'The user who organized it' },
              spotsTaken: { type: 'integer', example: 12 },
            },
          },
        ],
      },
    },
  },
}

export default swaggerSpec
