# Lebanon Trails

Lebanon Trails is a website that provides access to various hiking trips around Lebanon, providing comfort and maximizing hikers' enjoyment of the country's landscapes, from the northern mountains to the southern coast.

![Lebanon Trails home page while logged in](docs/home.png)

## Features
- Browse 19 trails across Lebanon, with photos from past hikes
- Trail pages with region, difficulty, distance and a full-screen photo gallery
- Join or leave upcoming group hikes, with live spots-left counts
- Register and log in (passwords hashed with bcrypt, JWT login tokens); you stay logged in after a refresh
- Organize a new group hike; only its organizer can edit or delete it
- Account page to change your name, email or password, or delete your account
- Everything is saved in a PostgreSQL database through our own Express API
- Light and dark mode, on phone, tablet and desktop

## Links
| | |
|---|---|
| **Live site (frontend)** | https://lebanon-trails-team.surge.sh |
| **Live API (backend)** | https://lebanon-trails-api.onrender.com |
| **API docs (Swagger)** | https://lebanon-trails-api.onrender.com/api-docs |
| **Repository** | https://github.com/Doha-gitt/lebanon-trails (frontend in the root, backend in `server/`) |

**Demo account:** doha@example.com / trails123, or register a new account.

The API runs on Render's free plan, which puts it to sleep after 15 minutes without visits. The first request after that can take up to a minute while it wakes up; after that the site is fast.

## Team
- Doha Sanaknaki
- Sarah Ghanawi
- Tala Daouk

## Topic and data entities
Topic: Lebanon Trails & Group Hikes
Main entities: **Trails**, **Group Hikes**, **Users**.

- **Trail:** name, region, difficulty, distance, description, cover photo and a gallery of photos from past hikes.
- **Group hike:** the trail it takes place on, title, date, start time, meeting point, duration, guide, number of spots (total and taken), description and what to bring.
- **User:** name, email and a bcrypt hash of the password.

**Database tables and relationships** (`server/db/schema.sql`):
- `users`
- `trails`
- `group_hikes`: each hike belongs to one trail (`trail_id → trails`) and one organizer (`organizer_id → users`). Only the organizer may edit or delete it.
- `hike_members`: which users joined which hikes (`user_id → users`, `hike_id → group_hikes`), so a user can join many hikes and a hike has many members.

Deleting a user or a hike removes the rows that depend on it (`ON DELETE CASCADE`).

## Built with
**Frontend**
- React (functional components and hooks) with Vite
- Tailwind CSS v4, with the team colours defined in `src/index.css`
- React Router for navigation between pages
- `fetch` through one shared helper, `src/api/client.js`

**Backend** (`server/`)
- Node.js and Express 5
- PostgreSQL, hosted on Neon, using the `pg` library
- `bcrypt` for password hashing and `jsonwebtoken` for login tokens (JWT)
- Middleware: `express.json()` for request bodies, `morgan` for request logging, `cors`, and our own 404 and error handlers (`server/src/middleware/errors.js`)
- `swagger-ui-express` for the public, interactive API docs

**Deployment and tools**
- Backend on Render (deploys automatically from `main`), database on Neon, frontend on surge.sh
- Git and GitHub, with one branch per feature merged through pull requests

## Running it locally
You need Node.js 20.19 or newer and a PostgreSQL database. A free database from https://neon.tech works, as does a local PostgreSQL install.

**1. Get the code**
```bash
git clone https://github.com/Doha-gitt/lebanon-trails.git
cd lebanon-trails
```

**2. Start the backend**
```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```
Open `server/.env` and fill in:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your PostgreSQL connection string (from Neon: Dashboard → Connect; keep `?sslmode=require` at the end) |
| `JWT_SECRET` | Any long random string |
| `PORT` | `4000` |
| `CLIENT_URL` | `http://localhost:5173` (the frontend address allowed by CORS) |

Then create the tables and load the starting data, and start the API:
```bash
npm run db:reset    # creates the tables from db/schema.sql and loads the users, trails and hikes
npm run dev         # API on http://localhost:4000, docs on http://localhost:4000/api-docs
```
`npm run db:reset` deletes everything in the database and starts over. Run it once at the start, or whenever you want a clean database.

**3. Start the frontend** (in a second terminal, from the project root)
```bash
npm install
npm run dev
```
Open the link it shows (usually http://localhost:5173). The frontend calls `http://localhost:4000` by default. To use another API, create a `.env` file in the project root containing `VITE_API_URL=https://your-api-address`.

Opening `index.html` directly in the browser shows a blank page. The site must be started with `npm run dev`.

**Deploying the frontend:** run `npm run build` with `VITE_API_URL` set to the live API, copy `dist/index.html` to `dist/200.html` so surge serves the app on every page address, then run `npx surge dist lebanon-trails-team.surge.sh`.

## How the data flows
In Phase 1 all data was mock arrays in the browser. In Phase 2 every page reads and saves through the API:

- **One helper for every request.** `src/api/client.js` adds the API address and the login token, sends and reads JSON, and turns server errors into messages the page can show.
- **Trails** are loaded from `GET /api/trails` (Trail List sends its search, filters and sort to the server as query parameters) and `GET /api/trails/:id`.
- **Group hikes** are kept in a shared context (`HikesProvider`), filled from `GET /api/group-hikes`. Joining, leaving, organizing, editing and deleting call the API, and the context is updated with the hike the server returns, so the new spots count or details appear straight away on every page.
- **Login** (`AuthProvider`) calls `/api/auth/login` or `/register` and keeps the returned JWT in local storage, so a refresh keeps you logged in; `/api/auth/me` reloads the user on start. The navbar shows your name, and the Account page uses `/api/users/me`.
- **Feedback:** pages show a loading message while a request runs, an error message with a Try again button when it fails, and buttons change to "Saving…" or "Logging in…" while waiting.
- `src/data/mockData.js` is no longer used by the site. It is kept because `npm run db:reset` loads the starting data from it.

## Screenshots

### Phase 2: connected to the API

**Log in:** the password is checked by the server, and its error is shown on the form.
![Login page showing "Invalid email or password"](docs/login-error.png)

**Register:** the server's error is shown when the email already has an account.
![Register page showing that the email already has an account](docs/register-error.png)

**Organizer's view of a hike:** only the user who organized it sees "Edit hike details" and "Delete hike".
![Group hike page with the organizer's Edit and Delete links](docs/organizer-buttons.png)

**Deleting a hike** asks for confirmation first.
![Confirmation before deleting a hike](docs/delete-confirm.png)

**Account page:** change your name and email, change your password, or delete your account.
![Account page: name and email](docs/account-details.png)
![Account page: change password and delete account](docs/account-password.png)

**Swagger API docs:** `GET /api/trails?region=Chouf` tried live, returning `200` and the Chouf trails.
![Swagger page with a GET /api/trails request and its response](docs/swagger.png)

### Pages from Phase 1 (now loading their data from the API)

**Trail list:** search with suggestions, and filters for region, length and difficulty.
![Trail List page while logged in](docs/trail-list.png)

**Trail page:** cover photo, trail details and upcoming group hikes.
![Trail Detail page](docs/trail-detail.jpg)

**Photos from past hikes:** clicking a photo opens a full-screen viewer.
![Photo viewer](docs/photo-viewer.jpg)

**Group hike page:** after joining, the spots-left count goes down and the meeting details are shown.
![Group Hike Detail page after joining](docs/group-hike-joined.jpg)

**Organize a hike:** the form checks every field before the hike is published.
![Organize a hike form with an error message](docs/organize-hike.jpg)

**Dark mode**
![Trail page in dark mode](docs/dark-mode.jpg)

**On a phone**

<img src="docs/phone.jpg" alt="Group hike page on a phone" width="300">

## API documentation

**Live API:** https://lebanon-trails-api.onrender.com
**Interactive docs (Swagger):** https://lebanon-trails-api.onrender.com/api-docs (every endpoint can be tried from the page). The same description as JSON is at `/api-docs.json`.

Locally the API runs on `http://localhost:4000`.

**General rules**
- Requests and responses are JSON. Send `Content-Type: application/json` with a body.
- Endpoints marked **JWT** need the token from login or register in a header: `Authorization: Bearer <token>`. Without a valid token they answer `401`.
- Every error has the same shape: `{ "error": "message" }`, with the matching status code (`400` invalid input, `401` not logged in, `403` not allowed, `404` not found, `409` conflict, `500` server error).
- Ids are sent as strings. Trail ids are readable slugs (`"barouk"`), user and hike ids are numbers as text (`"3"`).

### Summary

| Method | Endpoint | Auth | What it does |
|---|---|---|---|
| GET | `/api/health` | – | Check that the API is running |
| POST | `/api/auth/register` | – | Create an account, returns a token |
| POST | `/api/auth/login` | – | Log in, returns a token |
| GET | `/api/auth/me` | JWT | The logged-in user |
| PUT | `/api/users/me` | JWT | Update your own account |
| DELETE | `/api/users/me` | JWT | Delete your own account |
| GET | `/api/trails` | – | List trails, with search, filters and sorting |
| GET | `/api/trails/:id` | – | One trail |
| GET | `/api/group-hikes` | – | List group hikes, soonest first |
| GET | `/api/group-hikes/joined` | JWT | Ids of the hikes you joined |
| GET | `/api/group-hikes/:id` | – | One group hike |
| POST | `/api/group-hikes` | JWT | Organize a new hike (you become the organizer) |
| PUT | `/api/group-hikes/:id` | JWT, organizer only | Edit a hike |
| DELETE | `/api/group-hikes/:id` | JWT, organizer only | Delete a hike |
| POST | `/api/group-hikes/:id/join` | JWT | Join a hike |
| DELETE | `/api/group-hikes/:id/join` | JWT | Leave a hike |

### Auth

**`POST /api/auth/register`**
Request body:
```json
{ "name": "Sarah", "email": "sarah@example.com", "password": "secret123" }
```
Response `201`:
```json
{ "token": "eyJhbGciOiJIUzI1NiIs...", "user": { "id": "4", "name": "Sarah", "email": "sarah@example.com" } }
```
Errors: `400` missing field, invalid email or password under 6 characters; `409` email already registered.
The password is hashed with bcrypt before it is saved; the token is a JWT valid for 7 days.

**`POST /api/auth/login`**
Request body: `{ "email": "sarah@example.com", "password": "secret123" }`
Response `200`: same shape as register (`token` and `user`).
Errors: `400` missing email or password; `401` wrong email or password.

**`GET /api/auth/me`** (JWT)
Response `200`: `{ "id": "4", "name": "Sarah", "email": "sarah@example.com" }`
Errors: `401` no token, or the token is invalid or expired.

### Users

**`PUT /api/users/me`** (JWT)
Request body (send only the fields to change): `{ "name": "Sarah G.", "email": "sarah.g@example.com", "password": "newSecret123" }`
Response `200`: the updated user (`id`, `name`, `email`).
Errors: `400` invalid field; `401` not logged in; `409` email already registered.

**`DELETE /api/users/me`** (JWT)
Response `204` (no body). The user's organized hikes and hike memberships are deleted with the account.

### Trails

**`GET /api/trails`**
Optional query parameters, which can be combined:

| Parameter | Values | Meaning |
|---|---|---|
| `search` | text, up to 50 characters | A word in the trail name or region starts with this text, not case sensitive. `s` finds Sirjbeil and Jbaa South; `chouf` finds the Chouf trails |
| `region` | a region name | Only trails in this region, not case sensitive |
| `difficulty` | `Easy`, `Moderate`, `Hard` | Only trails of this difficulty, not case sensitive |
| `length` | `short`, `medium`, `long` | Under 5 km, 5 to 8 km, over 8 km |
| `sort` | `name` (default), `shortest`, `longest` | Order of the results |

Example: `GET /api/trails?region=Keserwan&difficulty=Moderate&sort=longest`

Response `200`: a list of trails (an empty list `[]` when nothing matches):
```json
[
  {
    "id": "barouk",
    "name": "Barouk",
    "region": "Chouf",
    "difficulty": "Moderate",
    "distanceKm": 9,
    "description": "Cedar forest that turns from golden meadows in summer to deep snow in winter.",
    "cover": { "src": "/images/trails/barouk/cover.jpg", "alt": "Frozen lake below snowy hills and dramatic clouds" },
    "photos": [{ "src": "/images/trails/barouk/1.jpg", "alt": "Golden grass meadow below a cedar-covered hill" }]
  }
]
```
Errors: `400` when a parameter has a value that is not allowed (for example `sort=price`), is given twice, or `search` is longer than 50 characters.

**`GET /api/trails/:id`**
Example: `GET /api/trails/barouk`
Response `200`: one trail, same shape as above. Errors: `404` no trail with this id.

### Group hikes

A group hike looks like this:
```json
{
  "id": "3",
  "organizerId": "1",
  "trailId": "barouk",
  "title": "Snowshoeing in the Barouk cedars",
  "date": "2026-12-05",
  "startTime": "08:00",
  "meetingPoint": "Barouk cedar reserve entrance",
  "durationHours": 5,
  "guide": "Rami",
  "spotsTotal": 20,
  "spotsTaken": 12,
  "description": "A slow snowshoe walk through the cedar forest to the frozen lake.",
  "whatToBring": ["Waterproof boots", "Warm layers, hat and gloves"]
}
```

**`GET /api/group-hikes`**: all hikes, soonest first. Optional `?trailId=barouk` for the hikes on one trail. Response `200`: a list of hikes.

**`GET /api/group-hikes/joined`** (JWT): ids of the hikes the user has joined, e.g. `["1", "4"]`.

**`GET /api/group-hikes/:id`**: one hike. Errors: `404` no hike with this id.

**`POST /api/group-hikes`** (JWT)
Request body: every field of the hike above except `id`, `organizerId` and `spotsTaken` (`whatToBring` is optional). The logged-in user becomes the organizer.
Response `201`: the new hike. Errors: `400` missing or invalid field; `401` not logged in.

**`PUT /api/group-hikes/:id`** (JWT, organizer only)
Request body: same as POST. Response `200`: the updated hike.
Errors: `400` invalid field; `401` not logged in; `403` you are not the organizer; `404` no hike with this id.

**`DELETE /api/group-hikes/:id`** (JWT, organizer only)
Response `204` (no body). Errors: `401`, `403` not the organizer, `404`.

**`POST /api/group-hikes/:id/join`** (JWT)
Takes one spot. Response `201`: the hike with the new `spotsTaken`.
Errors: `401`; `404`; `409` already joined, or the hike is full.

**`DELETE /api/group-hikes/:id/join`** (JWT)
Frees your spot. Response `200`: the hike with the new `spotsTaken`.
Errors: `401`; `404`; `409` you had not joined this hike.

## Team contributions

### Phase 2 (backend and integration)
- **Doha:**
  - Backend setup: the Express app with JSON parsing, morgan logging, and the 404 and error-handling middleware; the PostgreSQL schema (`schema.sql`) and the seed script; the `requireAuth` JWT middleware.
  - Group hike routes: list, get one, join and leave (in transactions so two people can't take the last spot), and organize, edit and delete with the organizer-only check and server-side validation.
  - Account routes (`PUT` and `DELETE /api/users/me`) and the Account page.
  - Frontend integration: the shared `api/client.js` helper, `HikesProvider` and `AuthProvider` on the API, Login, Register and the Organize/Edit form saving through the API with loading and error messages, and the organizer's Delete button.
  - Deployment: the database on Neon, the API on Render, and the frontend on surge pointed at the live API.
- **Sarah:**
  - Trail routes (`GET /api/trails` with search, region, difficulty, length and sort, and `GET /api/trails/:id`) with checks on every query parameter.
  - Swagger documentation at `/api-docs` and CORS so the deployed site can call the API.
  - Home and Trail List loading from the API, with the reusable `useApi` hook and `LoadStatus` component for loading, error and "no results" states.
  - The API documentation in this README.
- **Tala:**
  - `POST /api/auth/register`: checks that name, email and password are filled in, that the email is valid and that the password has at least 6 characters; rejects an email that is already registered (`409`); hashes the password with bcrypt and returns a JWT with the new user.
  - `POST /api/auth/login`: checks the password against the stored hash with `bcrypt.compare` and returns a JWT valid for 7 days. A wrong email and a wrong password get the same message, so nobody can find out which emails have accounts.
  - `GET /api/auth/me`: returns the logged-in user from the token, which keeps users logged in after a refresh.
  - `publicUser()`: makes sure the password hash is never sent back; the account routes reuse it.

### Phase 1 (frontend)
- **Doha:** Trail Detail and Group Hike Detail.
  - Trail Detail shows each trail's cover photo, region, difficulty and distance, its upcoming group hikes, and a gallery of photos from past hikes with a full-screen photo viewer.
  - Group Hike Detail shows a hike's date, time, meeting point, guide and what to bring, with a Join button that updates the number of spots left across the site.
  - Also provided the trail photos (93 photos from 19 places), and set up the project skeleton, routes, colour theme, logo and the shared hike data used by several pages.
- **Sarah:** Home and Trail List.
  - Home has a photo slider of featured trails, a difficulty picker that shows matching trails, a grid of regions, the next upcoming group hikes, and hiking tips that can be shown or hidden.
  - Trail List: shows all trails as photo cards with their difficulty and length. A search box suggests matching trails and regions while you type, and visitors can filter by region, difficulty and length, sort by name or distance, and clear all filters at once. A message appears when no trail matches.
- **Tala:** Login, Register, and the Organize/Edit Hike form.
  - Login Page is an interactive user authentication view built with client-side state handling and input validation. It validates email formats and non-empty inputs, then checks the email and password against the mock user accounts before logging the user in and redirecting to the trail list. The navbar then shows the user's name and a Log out button.
  - Register Page is a new user onboarding interface that collects user credentials with real-time field validation. It verifies that all fields are populated, validates proper email formatting, ensures passwords meet a minimum character length, checks for matching password confirmations, rejects an email that is already registered, and appends the new account to local mock state before redirecting to login.
  - Organize Hike Form is a dynamic form component that handles publishing new community hikes and editing existing ones. It features comprehensive client-side validation including numerical bounds on duration and number of spots and calendar restrictions preventing past date selection, and updates the shared mock hikes array so the hike instantly appears on its own page, its trail's page and the home page.

## Technical challenges and how we solved them
- **Two people taking the last spot.** If two users joined a full-but-one hike at the same moment, both could pass the "spots left?" check. Join, leave and edit now run in a database transaction that locks the hike row (`SELECT … FOR UPDATE`), so the second request waits and then gets "This hike is full".
- **Keeping the spots count right.** Leaving a hike, deleting an account and lowering a hike's number of spots could all leave `spots_taken` wrong. Deleting an account gives back the spot on every hike the user joined, and an organizer can't set fewer spots than people who have already joined.
- **Changing the frontend without rewriting every page.** The API returns JSON with the same field names as Phase 1's `mockData.js` (camelCase, ids as strings), and the database rows are converted in one place, so most pages only had to swap where the data came from.
- **Only the organizer may edit or delete a hike.** The organizer is always taken from the login token, never from the request body, and the server answers `403` to anyone else. The Edit and Delete buttons are also hidden from other users.
- **Route order.** Express would read `GET /api/group-hikes/joined` as a hike with the id "joined", so that route is declared before `/:id`. Ids that are not whole numbers return `404` instead of a database error.
- **Time zones.** Render runs in UTC, so near midnight its "today" is a different day than in Lebanon, which would break the "date can't be in the past" check. The server uses Beirut time for that check.
- **The same checks on both sides.** Someone calling the API directly (for example from Swagger) could skip the form's checks, so the server repeats every rule of the Organize/Edit form and the database column limits.
- **Deployment.** The live site on surge and the API on Render are on different domains, so the API only allows the site's address through CORS. Surge showed a 404 when a page such as `/trails/barouk` was refreshed, which a `200.html` copy of the app fixed. Render's free plan sleeps after inactivity, so every page shows a loading message and a Try again button instead of a blank page.

## Use of AI tools
- Our team used AI tools, including Claude (an AI assistant), to help write and improve the code, and for the colour theme and the page styling. We chose the content, photos, design and features, and reviewed and tested the results.

